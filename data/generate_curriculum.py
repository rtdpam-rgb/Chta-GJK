"""Generate a reproducible Hindi/English foundational learning corpus.

Run from the repository root:
    python data/generate_curriculum.py
The generated JSONL is synthetic educational material; review it before training.
"""
import json
from pathlib import Path

OUT = Path("data/curriculum.jsonl")
HINDI_0_100 = [
  "शून्य",
  "एक",
  "दो",
  "तीन",
  "चार",
  "पाँच",
  "छह",
  "सात",
  "आठ",
  "नौ",
  "दस",
  "ग्यारह",
  "बारह",
  "तेरह",
  "चौदह",
  "पंद्रह",
  "सोलह",
  "सत्रह",
  "अठारह",
  "उन्नीस",
  "बीस",
  "इक्कीस",
  "बाईस",
  "तेईस",
  "चौबीस",
  "पच्चीस",
  "छब्बीस",
  "सत्ताईस",
  "अट्ठाईस",
  "उनतीस",
  "तीस",
  "इकतीस",
  "बत्तीस",
  "तैंतीस",
  "चौंतीस",
  "पैंतीस",
  "छत्तीस",
  "सैंतीस",
  "अड़तीस",
  "उनतालीस",
  "चालीस",
  "इकतालीस",
  "बयालीस",
  "तैंतालीस",
  "चवालीस",
  "पैंतालीस",
  "छियालीस",
  "सैंतालीस",
  "अड़तालीस",
  "उनचास",
  "पचास",
  "इक्यावन",
  "बावन",
  "तिरपन",
  "चौवन",
  "पचपन",
  "छप्पन",
  "सत्तावन",
  "अट्ठावन",
  "उनसठ",
  "साठ",
  "इकसठ",
  "बासठ",
  "तिरसठ",
  "चौंसठ",
  "पैंसठ",
  "छियासठ",
  "सड़सठ",
  "अड़सठ",
  "उनहत्तर",
  "सत्तर",
  "इकहत्तर",
  "बहत्तर",
  "तिहत्तर",
  "चौहत्तर",
  "पचहत्तर",
  "छिहत्तर",
  "सतहत्तर",
  "अठहत्तर",
  "उनासी",
  "अस्सी",
  "इक्यासी",
  "बयासी",
  "तिरासी",
  "चौरासी",
  "पचासी",
  "छियासी",
  "सत्तासी",
  "अट्ठासी",
  "नवासी",
  "नब्बे",
  "इक्यानवे",
  "बानवे",
  "तिरानवे",
  "चौरानवे",
  "पचानवे",
  "छियानवे",
  "सत्तानवे",
  "अट्ठानवे",
  "निन्यानवे",
  "एक सौ"
]

def emit(rows):
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\\n")


def main():
    rows = []
    def add(text, topic):
        rows.append({"text": text, "topic": topic})

    add("User: अंग्रेज़ी के बड़े अक्षर A से Z तक बताओ।\\nAssistant: ABCDEFGHIJKLMNOPQRSTUVWXYZ।", "english_alphabet")
    add("User: अंग्रेज़ी के छोटे अक्षर a से z तक बताओ।\\nAssistant: abcdefghijklmnopqrstuvwxyz।", "english_alphabet")
    add("User: हिंदी के स्वर बताओ।\\nAssistant: अ, आ, इ, ई, उ, ऊ, ऋ, ए, ऐ, ओ, औ, अं, अः।", "hindi_alphabet")
    add("User: हिंदी के व्यंजन बताओ।\\nAssistant: क, ख, ग, घ, ङ; च, छ, ज, झ, ञ; ट, ठ, ड, ढ, ण; त, थ, द, ध, न; प, फ, ब, भ, म; य, र, ल, व; श, ष, स, ह; क्ष, त्र, ज्ञ।", "hindi_alphabet")
    for n in range(101):
        if n < len(HINDI_0_100):
            add(f"User: {n} को हिंदी में क्या कहते हैं?\\nAssistant: {n} को हिंदी में {HINDI_0_100[n]} कहते हैं।", "numbers")
        add(f"User: What number comes after {n}?\\nAssistant: {n + 1}.", "numbers")
    for n in range(1, 1001):
        sequence = ", ".join(str(i) for i in range(1, n + 1))
        add(f"User: {n} तक गिनती बताओ।\\nAssistant: {sequence}।", "counting")
    for a in range(1, 101):
        table = "। ".join(f"{a} गुणा {i} बराबर {a*i}" for i in range(1, 11))
        add(f"User: {a} का पहाड़ा सुनाओ।\\nAssistant: {table}।", "multiplication_tables")
    for a in range(31):
        for b in range(31):
            add(f"User: {a} + {b} कितना होता है?\\nAssistant: {a} + {b} = {a+b}।", "arithmetic_addition")
            add(f"User: {a} गुणा {b} कितना होता है?\\nAssistant: {a} × {b} = {a*b}।", "arithmetic_multiplication")
            if a >= b:
                add(f"User: {a} में से {b} घटाओ।\\nAssistant: {a} - {b} = {a-b}।", "arithmetic_subtraction")
    for a in range(1, 31):
        for b in range(1, 13):
            add(f"User: {a*b} को {a} से भाग दो।\\nAssistant: {a*b} ÷ {a} = {b}।", "arithmetic_division")
    emit(rows)
    print(f"Wrote {len(rows)} examples to {OUT}")


if __name__ == "__main__":
    main()
