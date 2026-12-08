from __future__ import annotations

import argparse

from PIL import Image

from .pipeline import GulabImagePipeline, save_png


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate or edit an image with Gulab AI.")
    parser.add_argument("--prompt", required=True)
    parser.add_argument("--image", help="Optional source image for image-to-image editing.")
    parser.add_argument("--output", default="gulab_outputs/gulab.png")
    parser.add_argument("--steps", type=int, default=25)
    parser.add_argument("--seed", type=int)
    args = parser.parse_args()

    model = GulabImagePipeline()
    if args.image:
        with Image.open(args.image) as source:
            result = model.edit(source, args.prompt, steps=args.steps, seed=args.seed)
    else:
        result = model.generate(args.prompt, steps=args.steps, seed=args.seed)
    print(f"Saved: {save_png(result, args.output)}")


if __name__ == "__main__":
    main()
