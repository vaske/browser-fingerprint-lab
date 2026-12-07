import unittest
from analyze import analyze


def observation(value, time, environment='test'):
    return {'environment': environment, 'result': {'schemaVersion': '1', 'collectedAt': time, 'durationMs': 10, 'signals': [{'name': 'x', 'value': value, 'status': 'success', 'durationMs': 2}]}}


class AnalysisTest(unittest.TestCase):
    def test_known_distribution_and_environment_stability(self):
        r = analyze([observation('a', '1'), observation('a', '2'), observation('b', '3'), observation('b', '4')])
        self.assertEqual(r['signals']['x']['entropy_bits'], 1)
        self.assertAlmostEqual(r['signals']['x']['sample_pair_collision_rate'], 1 / 3)
        self.assertAlmostEqual(r['signals']['x']['within_environment_unchanged_rate'], 2 / 3)
        self.assertEqual(r['joint_entropy_bits'], 1)

    def test_no_stability_without_labels(self):
        self.assertIsNone(analyze([observation('a', '1', ''), observation('a', '2', '')])['signals']['x']['within_environment_unchanged_rate'])

    def test_empty_sample(self):
        self.assertIsNone(analyze([])['joint_entropy_bits'])


if __name__ == '__main__':
    unittest.main()
