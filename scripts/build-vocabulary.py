"""Build offline exam-related mappings from pinned ECDICT and CC-CEDICT snapshots."""
import argparse
import csv
import json
import re
from pathlib import Path

TAG_BITS = {'cet4': 1, 'cet6': 2, 'ielts': 4, 'toefl': 8}
CHINESE = re.compile(r'[\u3400-\u4dbf\u4e00-\u9fff]{2,5}')
WORD = re.compile(r'[a-z][a-z-]{1,23}')
LINE = re.compile(r'\S+ (\S+) \[([^\[\]]+)\] /(.*)/')
# Keep alternatives out of mixed text rather than choosing among unrelated
# senses, e.g. 王冠 (crown) versus the verb to crown.
EXCLUDE = {'什么','怎么','那个','这个','自己','可以','事情','东西','地方','所有','今天','明天','他们','我们','女士','先生'}

def read_tags(file):
    result = {}
    with open(file, encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream):
            word = row['word']
            mask = sum(TAG_BITS.get(tag, 0) for tag in set(row['tag'].split()))
            if not mask or not WORD.fullmatch(word) or not row['translation'].startswith('n. '):
                continue
            rank = min((int(x) for x in (row['frq'], row['bnc']) if x.isdigit() and int(x) > 0), default=999999)
            if rank <= 18000:
                primary = row['translation'].split(r'\n', 1)[0][3:]
                checked = {s.strip() for s in re.split(r'[,，;；、]', primary)}
                result[word] = (mask, rank, checked)
    return result

def build(ecdict, cedict, curated):
    tags = read_tags(ecdict)
    senses = {}
    proper_names = set()
    with open(cedict, encoding='utf-8-sig') as stream:
        for line in stream:
            entry = LINE.fullmatch(line.strip())
            if not entry:
                continue
            source, pinyin, raw = entry.groups()
            if not CHINESE.fullmatch(source) or source in EXCLUDE:
                continue
            glosses = [g for g in raw.split('/') if not g.startswith(('CL:', 'classifier:', 'variant of ', 'see ', 'old variant of '))]
            if pinyin[0].isupper() or (glosses and glosses[0][0:1].isupper()):
                proper_names.add(source)
                continue
            if not glosses or glosses[0] not in tags:
                continue
            target = glosses[0]
            # The authored starter dictionary takes precedence. Preserve a
            # single canonical mapping for saved words across range switches.
            if source in curated and curated[source] != target:
                continue
            mask, rank, checked = tags[target]
            if source not in checked:
                continue
            senses.setdefault(source, []).append((target, mask, rank, pinyin, glosses[1:3]))
    rows = []
    for source, matches in sorted(senses.items()):
        if source in proper_names or len({m[0] for m in matches}) != 1:
            continue
        target, mask, rank, pinyin, extra = min(matches, key=lambda m: (m[2], m[0], m[3]))
        rows.append([source,target,mask,pinyin,extra])
    return rows

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('ecdict_csv')
    parser.add_argument('cedict_text')
    parser.add_argument('--out', default='dist/data/exam-vocabulary.js')
    args = parser.parse_args()
    starter = Path(__file__).resolve().parents[1] / 'dist' / 'providers.js'
    curated = dict(re.findall(r"\['([^']+)','([^']+)'", starter.read_text(encoding='utf-8')))
    rows = build(args.ecdict_csv, args.cedict_text, curated)
    output = '// Derived vocabulary data. See vocabulary-sources.txt.\nexport const examVocabulary = '
    output += json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n'
    Path(args.out).write_text(output, encoding='utf-8')
    for tag, bit in TAG_BITS.items():
        selected = [row for row in rows if row[2] & bit]
        print(f'{tag}: {len(selected)} mappings, {len({row[1] for row in selected})} English headwords')

if __name__ == '__main__':
    main()
