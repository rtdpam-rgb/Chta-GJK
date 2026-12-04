"""Run an interactive local chat loop using a trained checkpoint."""
import argparse
import torch
from src.model import TinyGPT


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--checkpoint", default="checkpoints/model.pt")
    p.add_argument("--max-new-tokens", type=int, default=250)
    args = p.parse_args()
    device = "cuda" if torch.cuda.is_available() else "cpu"
    ckpt = torch.load(args.checkpoint, map_location=device, weights_only=False)
    vocab = ckpt["vocab"]
    stoi = {ch: i for i, ch in enumerate(vocab)}
    itos = {i: ch for i, ch in enumerate(vocab)}
    model = TinyGPT(len(vocab), **ckpt["config"]).to(device)
    model.load_state_dict(ckpt["model"])
    model.eval()
    print("Chta-GJK local model. Type /exit to stop.")
    while True:
        prompt = input("You: ").strip()
        if prompt.lower() in {"/exit", "/quit"}:
            break
        unknown = [ch for ch in prompt if ch not in stoi]
        if unknown:
            print("Model vocabulary does not include some characters. Add them to training data and retrain.")
            continue
        ids = torch.tensor([[stoi[ch] for ch in ("\nUser: " + prompt + "\nAssistant: ")]], device=device)
        out = model.generate(ids, max_new_tokens=args.max_new_tokens)
        answer = "".join(itos[int(i)] for i in out[0].tolist())
        print(answer.split("\nAssistant: ", 1)[-1])


if __name__ == "__main__":
    main()
