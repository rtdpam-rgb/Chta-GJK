"""Run an interactive local chat loop using a trained checkpoint."""
import argparse

import torch

from src.model import TinyGPT
from src.tokenizer_factory import decode_generated, tokenizer_from_checkpoint
from src.retrieval import TfidfRetriever, load_qa


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkpoint", default="checkpoints/model.pt")
    parser.add_argument("--max-new-tokens", type=int, default=250)
    parser.add_argument("--temperature", type=float, default=0.8)
    parser.add_argument("--top-k", type=int, default=40)
    parser.add_argument("--history-turns", type=int, default=4)
    parser.add_argument("--knowledge", default="data/seed.jsonl,data/curriculum.jsonl,data/language_and_dialogue.jsonl", help="Comma-separated JSONL files used by /lookup")
    args = parser.parse_args()
    if args.max_new_tokens < 1 or args.history_turns < 0:
        parser.error("--max-new-tokens must be positive and --history-turns non-negative")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    checkpoint = torch.load(args.checkpoint, map_location=device, weights_only=False)
    tokenizer = tokenizer_from_checkpoint(checkpoint)
    model_config = dict(checkpoint["config"])
    model_config.pop("vocab_size", None)
    model = TinyGPT(tokenizer.vocab_size, **model_config).to(device)
    model.load_state_dict(checkpoint["model"])
    model.eval()

    history = []
    retriever = TfidfRetriever(load_qa(args.knowledge))
    print("Chta-GJK local model. Use /lookup QUESTION for stored examples, /reset to clear context, /exit to stop.")
    while True:
        prompt = input("You: ").strip()
        if prompt.lower() in {"/exit", "/quit"}:
            break
        if prompt.lower() == "/reset":
            history.clear()
            print("Conversation context cleared.")
            continue
        if prompt.lower().startswith("/lookup "):
            results = retriever.search(prompt[8:].strip(), limit=3)
            if not results or results[0]["score"] < 0.12:
                print("Knowledge lookup: no close matching example found.")
            else:
                for item in results:
                    print("Match ({:.2f}): {}".format(item["score"], item["question"]))
                    print("Stored answer:", item["answer"])
            continue
        if not prompt:
            continue

        conversation = history[-args.history_turns:] if args.history_turns else []
        transcript = "".join(f"User: {user_text}\nAssistant: {assistant_text}\n" for user_text, assistant_text in conversation)
        full_prompt = transcript + f"User: {prompt}\nAssistant:"
        prompt_ids = tokenizer.encode(full_prompt)
        context_ids = prompt_ids[-model.block_size:]
        ids = torch.tensor([context_ids], dtype=torch.long, device=device)
        with torch.no_grad():
            output = model.generate(ids, max_new_tokens=args.max_new_tokens, temperature=args.temperature, top_k=args.top_k)
        # Decode only fresh output tokens. Byte-BPE context truncation may
        # begin inside a UTF-8 code point; decoding the whole prompt can fail.
        answer = decode_generated(tokenizer, output[0].tolist()[len(context_ids):])]
        answer = answer.split("\nUser:", 1)[0].strip()
        if not answer:
            answer = "(Model did not generate a response. Try retraining or adjusting generation settings.)"
        print("Assistant:", answer)
        history.append((prompt, answer))


if __name__ == "__main__":
    main()
