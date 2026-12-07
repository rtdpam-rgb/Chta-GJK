"""Register, promote, inspect and roll back Chta GJK model versions."""
import argparse
import json

from ai_platform.registry import (
    list_models,
    promote_candidate,
    register_candidate,
    rollback,
)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--registry", default="artifacts/model_registry.json")
    commands = parser.add_subparsers(dest="command", required=True)

    add = commands.add_parser("register", help="Register an evaluated checkpoint as a candidate")
    add.add_argument("--version", required=True)
    add.add_argument("--checkpoint", required=True)
    add.add_argument("--evaluation", required=True)
    add.add_argument("--run-manifest", required=True)

    promote = commands.add_parser("promote", help="Promote a verified candidate to active")
    promote.add_argument("--version", required=True)

    commands.add_parser("rollback", help="Switch active model to the retained previous version")
    commands.add_parser("list", help="Show registered model versions")
    args = parser.parse_args()

    if args.command == "register":
        result = register_candidate(
            args.version, args.checkpoint, args.evaluation, args.run_manifest, args.registry
        )
    elif args.command == "promote":
        result = promote_candidate(args.version, args.registry)
    elif args.command == "rollback":
        result = rollback(args.registry)
    else:
        result = list_models(args.registry)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
