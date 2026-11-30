#!/usr/bin/env python3
"""Export the paper's analysis tables that the home page charts need.

Usage: python3 scripts/export-findings.py --source /path/to/velxio-automation \
         [--paper /path/to/iot_agent_paper]

Reads only the generated analysis outputs under cli/testbench/paper and the
paper's HIL table. Writes public/data/findings.json and registers it in the
existing manifest. Runtime never needs either source checkout.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'public/data'

# Analysis text uses the same "<vendor>__<model>" ids as catalog.json.
def model_id(raw: str) -> str:
    return raw

LEVEL = {'Compile': 'nosim', 'Run': 'sim_s', 'Interact': 'sim', 'nosim': 'nosim', 'sim_s': 'sim_s', 'sim': 'sim'}


def num(value: str):
    value = value.strip()
    if value in ('', '--'):
        return None
    return float(value) if '.' in value else int(value)


def tsv(path: Path, ids: dict[str, str]):
    with path.open() as f:
        rows = list(csv.DictReader(f, delimiter='\t'))
    out = [{k: (v if k in ('model', 'cond', 'target', 'task') else num(v)) for k, v in row.items()} for row in rows]
    for row in out:
        if row['model'] != 'All models':
            row['model'] = ids[row['model']]
    return out


def modality(path: Path, display_to_id: dict[str, str]):
    lines = path.read_text().splitlines()
    pooled, per_model = [], {}
    i = 2
    while lines[i].strip():
        m = re.match(r'(.+?)\s{2,}(\d+)\s+(\d+)\s+(\d+)\s+([\d.]+)\s+([\d.]+)\s+([+-][\d.]+)', lines[i])
        assert m, lines[i]
        pooled.append({'group': m[1].strip(), 'tasks': int(m[2]), 'runs': int(m[3]), 'failed': int(m[4]),
                       'run': float(m[5]), 'interact': float(m[6]), 'gap': float(m[7])})
        i += 1
    header = next(j for j in range(i, len(lines)) if lines[j].startswith('group'))
    # Columns follow catalog order; display names may be truncated to 17 chars.
    models = list(display_to_id.values())
    for name in display_to_id:
        assert name[:17] in lines[header], name
    for line in lines[header + 1:]:
        if not line.strip():
            break
        group = line[:22].strip()
        cells = re.findall(r'(\d+)\s*/\s*(\d+)\s*\(\s*(\d+)\)|--', line[22:])
        assert len(cells) == len(models), line
        for model, cell in zip(models, cells):
            per_model.setdefault(model, {})[group] = None if not cell[0] else {'run': int(cell[0]), 'interact': int(cell[1]), 'failed': int(cell[2])}
    return pooled, per_model


def cost_table(path: Path):
    text = path.read_text()
    block = text.split('mean cost per task')[1].split('\n\n')[0].splitlines()[2:]
    out = {}
    for line in block:
        parts = line.split()
        model = model_id(parts[0])
        vals = [float(p.rstrip('%x')) for p in parts[1:]]
        out[model] = {'nosim': {'cost': vals[0], 'pass': vals[1]}, 'sim_s': {'cost': vals[2], 'pass': vals[3]},
                      'sim': {'cost': vals[4], 'pass': vals[5]}, 'costRatio': vals[6]}
    return out


def step_curves(path: Path):
    text = path.read_text()
    block = text.split('pass rate (%) at step k')[1].split('\n\n')[0].strip().splitlines()
    ks = [int(k[1:]) for k in block[0].split()[4:]]
    curves = {}
    for line in block[1:]:
        parts = line.split()
        model, mode = model_id(parts[0]), parts[1]
        curves.setdefault(model, {})[mode] = {'n': int(parts[2]), 'medianStop': int(parts[3]), 'pass': [float(v) for v in parts[4:]]}
    return ks, curves


def oracle(path: Path):
    rows = []
    for line in path.read_text().splitlines()[1:]:
        m = re.match(r'(\S+)\s+(.+?\))\s+(\d+)\s+(\d+)\s+([\d.]+)\s+([\d.]+)-\s*([\d.]+)', line)
        if m:
            rows.append({'board': m[1], 'oracle': m[2], 'accepted': int(m[3]), 'broken': int(m[4]),
                         'fdr': float(m[5]), 'ci': [float(m[6]), float(m[7])]})
    return rows


def hil(tex: Path):
    body = tex.read_text().split(r'\label{tab:hil_agreement}')[1].split(r'\bottomrule')[0]
    rows = []
    for line in body.splitlines():
        m = re.match(r'\s*(ATmega328P|ATmega2560|ESP32-S3|nRF52840)\s*&\s*\\mycode\{(\w+)\}\s*&\s*(\d+)\s*&\s*(\d+)/(\d+)\s*&\s*(\d+)/(\d+)', line)
        if m:
            rows.append({'board': m[1], 'emulator': m[2], 'sampled': int(m[3]), 'passAgree': int(m[4]), 'passTotal': int(m[5]),
                         'failAgree': int(m[6]), 'failTotal': int(m[7])})
    assert len(rows) == 4 and sum(r['sampled'] for r in rows) == 60
    return rows


def workflow(scal: Path):
    def rows(name):
        with (scal / 'data' / name).open() as f:
            return list(csv.DictReader(f))
    findings = rows('review_findings.csv')
    convergence = rows('convergence.csv')
    fixes = rows('port_shared_fixes.csv')
    parts = rows('parts.csv')
    real = lambda stage: sum(r['stage'] == stage and r['real'] == 'True' for r in findings)
    by_location = {}
    for r in fixes:
        by_location[r['location']] = by_location.get(r['location'], 0) + 1
    conv = {f"{r['stage']}:{r['when']}:{r['measure']}": [int(r['passed']), int(r['total'])] for r in convergence}
    return {
        'peripherals': len(parts), 'tasks': sum(int(p['tasks']) for p in parts),
        'componentReviewFindings': real('C'), 'taskReviewFindings': real('T'), 'portReviewFindings': real('P'),
        'blind': [conv['T:iteration 1:blind solves pass (task x model)'], conv['T:final:blind solves pass (task x model)']],
        'port': [conv['P:first run:task golds pass on new targets (task x target)'], conv['P:final:task golds pass on new targets (task x target)']],
        'sharedFixes': by_location,
        # Headline per-task costs as reported in the paper's scaling paragraph.
        'paper': {'firstTargetMin': 66, 'firstTargetUsd': 7.94, 'extraTargetMin': 30, 'extraTargetUsd': 1.97, 'humanMinPerTask': 4.6,
                  'stage1': {'datasheets': [45, 19], 'drivers': [34, 22], 'photos': [65, 17], 'checklistRows': 1085, 'designDecisions': 61}},
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, default=Path('/Users/scott/dev/velxio-automation'))
    parser.add_argument('--paper', type=Path, default=Path('/Users/scott/dev/iot_agent_paper'))
    args = parser.parse_args()
    paper = args.source / 'cli/testbench/paper'
    catalog = json.loads((DATA / 'catalog.json').read_text())
    display_to_id = {name: mid for mid, name in catalog['models'].items()}

    sources = {
        'modality': paper / 'modality_and_scaling/output/modality.txt',
        'scaling': paper / 'modality_and_scaling/output/scaling.txt',
        'steps': paper / 'acc_vs_steps/output/acc_vs_steps.txt',
        'oracle': paper / 'baseline/output/oracle_fdr.txt',
        'rescued': paper / 'deep_dive/rescued_by_sim.tsv',
        'failed': paper / 'deep_dive/failed_with_sim.tsv',
        'interact': paper / 'deep_dive/interact_breakdown.tsv',
        'actions': paper / 'deep_dive/loop_usage.tsv',
        'hil': args.paper / 'sections/evaluation_v2.tex',
    }
    bare = {mid.split('__', 1)[1]: mid for mid in catalog['models']}
    pooled, per_model = modality(sources['modality'], display_to_id)
    ks, curves = step_curves(sources['steps'])
    findings = {
        'schema': 1,
        'modality': {'pooled': pooled, 'perModel': per_model},
        'cost': cost_table(sources['scaling']),
        'steps': {'k': ks, 'curves': curves},
        'oracle': oracle(sources['oracle']),
        'rescued': tsv(sources['rescued'], bare),
        'failed': tsv(sources['failed'], bare),
        'interact': tsv(sources['interact'], bare),
        'loop': tsv(sources['actions'], bare),
        'hil': hil(sources['hil']),
        'workflow': workflow(paper / 'scalability'),
        'provenance': {name: {'path': str(path.relative_to(args.paper if name == 'hil' else args.source)),
                              'sha256': hashlib.sha256(path.read_bytes()).hexdigest()} for name, path in sources.items()},
    }
    for model in findings['cost']:
        assert model in catalog['models'], model
    out = DATA / 'findings.json'
    raw = json.dumps(findings, separators=(',', ':')).encode()
    out.write_bytes(raw)
    manifest_path = DATA / 'manifest.json'
    manifest = json.loads(manifest_path.read_text())
    manifest['assets'] = [a for a in manifest['assets'] if a.get('path') != 'findings.json']
    manifest['assets'].append({'path': 'findings.json', 'bytes': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()})
    manifest['findingsSources'] = findings['provenance']
    manifest['bytes'] = sum(x['bytes'] for x in manifest['assets'])
    manifest_path.write_text(json.dumps(manifest, separators=(',', ':')))
    print(json.dumps({'bytes': len(raw), 'modalityGroups': len(pooled), 'stepModels': len(curves), 'hil': len(findings['hil'])}))


if __name__ == '__main__':
    main()
