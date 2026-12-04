"""Run an interactive local chat loop using a trained checkpoint."""
import argparse

import torch

from src.model import TinyGPT


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkpoint", default="checkpoints/model.pt")
    parser.add_argument("--max-new-tokens", type=int, default=250)
    parser.add_argument("--temperature", type=float, default=0.8)
    parser.add_argument("--top-k", type=int, default=40)
    parser.add_argument("--history-turns", type=int, default=4)
    args = parser.parse_args()

    if args.max_new_tokens < 1 or args.history_turns < 0:
        parser.error("--max-new-tokens must be positive and --history-turns non-negative")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    checkpoint = torch.load(args.checkpoint, map_location=device, weights_only=False)
    vocab = checkpoint["vocab"]
    stoi = {char: index for index, char in enumerate(vocab)}
    itos = {index: char for index, char in enumerate(vocab)}

    model = TinyGPT(len(vocab), **checkpoint["config"]).to(device)
    model.load_state_dict(checkpoint["model"])
    model.eval()

    history = []
    print("Chta-GJK local model. Type /exit to stop; /reset clears chat context.")
    while True:
        prompt = input("You: ").strip()
        if prompt.lower() in {"/exit", "/quit"}:
            break
        if prompt.lower() == "/reset":
            history.clear()
            print("Conversation context cleared.")
            continue
        if not prompt:
            continue

        conversation = history[-args.history_turns:] if args.history_turns else []
        transcript = "".join(
            f"User: {user_text}\nAssistant: {assistant_text}\n"
            for user_text, assistant_text in conversation
        )
        current_turn = f"User: {prompt}\nAssistant:"
        full_prompt = transcript + current_turn
        unknown = sorted(set(char for char in full_prompt if char not in stoi))
        if unknown:
            print(
                "Model vocabulary is missing character(s): "
                + " ".join(repr(char) for char in unknown)
                + ". Add examples containing them and retrain."
            )
            continue

        prompt_ids = [stoi[char] for char in full_prompt]
        context_ids = prompt_ids[-model.block_size:]
        ids = torch.tensor([context_ids], dtype=torch.long, device=device)
        with torch.no_grad():
            output = model.generate(
                ids,
                max_new_tokens=args.max_new_tokens,
                temperature=args.temperature,
                top_k=args.top_k,
            )
        generated = "".join(itos[int(index)] for index in output[0].tolist())
        answer = generated[len("".join(itos[index] for index in context_ids)):]
        answer = answer.split("\nUser:", 1)[0].strip()
        if not answer:
            answer = "(Model did not generate a response. Try retraining or adjusting generation settings.)"
        print("Assistant:", answer)
        history.append((prompt, answer))


if __name__ == "__main__":
    main()
