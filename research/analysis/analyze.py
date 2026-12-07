"""Descriptive sample statistics. Standard library only; no population claims."""
import argparse
import json
import math
from collections import Counter, defaultdict
from pathlib import Path


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=False)


def percentile(values, p):
    return sorted(values)[max(0, math.ceil(len(values) * p) - 1)] if values else None


def analyze(observations):
    signals = defaultdict(list)
    timings = defaultdict(list)
    environments = defaultdict(list)
    for item in observations:
        result = item.get('result', item)
        if result.get('schemaVersion') != '1':
            raise ValueError('Unsupported schemaVersion')
        names = set()
        for signal in result['signals']:
            name = signal['name']
            if name in names:
                raise ValueError('Duplicate collector name')
            names.add(name)
            if signal['status'] not in ('success', 'unsupported', 'error'):
                raise ValueError('Invalid signal status')
            signals[name].append(canonical([signal['status'], signal['value']]))
            timings[name].append(signal['durationMs'])
        # Unlabeled observations cannot establish same-environment stability.
        if item.get('environment'):
            environments[item['environment']].append(result)
    report = {'observations': len(observations), 'labeled_environments': len(environments), 'signals': {}}
    for name, values in sorted(signals.items()):
        counts = Counter(values)
        n = len(values)
        pairs = n * (n - 1) // 2
        collisions = sum(v * (v - 1) // 2 for v in counts.values())
        matched = comparable = 0
        for results in environments.values():
            ordered = sorted(results, key=lambda r: r['collectedAt'])
            for a, b in zip(ordered, ordered[1:]):
                left = next((s for s in a['signals'] if s['name'] == name), None)
                right = next((s for s in b['signals'] if s['name'] == name), None)
                if left is not None and right is not None:
                    comparable += 1
                    matched += canonical([left['status'], left['value']]) == canonical([right['status'], right['value']])
        report['signals'][name] = {
            'observed': n, 'distinct_values': len(counts),
            'entropy_bits': -sum(v / n * math.log2(v / n) for v in counts.values()),
            'sample_pair_collision_rate': collisions / pairs if pairs else None,
            'within_environment_unchanged_rate': matched / comparable if comparable else None,
            'comparable_adjacent_pairs': comparable,
            'duration_ms': {'median': percentile(timings[name], .5), 'p95': percentile(timings[name], .95), 'p99': percentile(timings[name], .99)},
        }
    durations = [item.get('result', item)['durationMs'] for item in observations]
    report['collection_duration_ms'] = {key: percentile(durations, p) for key, p in [('median', .5), ('p95', .95), ('p99', .99)]}
    # Joint distribution preserves correlations rather than summing marginal entropy.
    joint = Counter(canonical(sorted([(s['name'], s['status'], s['value']) for s in item.get('result', item)['signals']], key=lambda s: s[0])) for item in observations)
    n = len(observations)
    report['joint_entropy_bits'] = -sum(v / n * math.log2(v / n) for v in joint.values()) if n else None
    report['limitations'] = ['Descriptive sample statistics, not population uniqueness.', 'Repeated observations are dependent samples.', 'Stability requires correct self-reported environment labels.', 'Unsupported and error statuses remain distinct; absent collectors excluded per signal.', 'Different collector configurations change joint entropy; compare like configurations.']
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    data = json.loads(args.input.read_text())
    if not isinstance(data, list) or not data:
        raise SystemExit('Expected a non-empty observation array')
    report = json.dumps(analyze(data), indent=2, allow_nan=False)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(report + '\n')
    else:
        print(report)
