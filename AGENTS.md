# Repository implementation guidance

Read SPEC.md and RESEARCH.md before changing measurement semantics. Keep the SDK independent of React and backend infrastructure. Do not add automatic transmission, persistent identifiers or covert collection. Keep unsupported APIs, collection errors and absent signals distinct. Exclude timings and timestamps from value comparison.

Document collector limitations and version schema changes. Use actual collected values; label any future synthetic fixtures explicitly. Do not commit raw identifying datasets. Run pnpm check, pnpm test, pnpm build, browser tests and Python analysis tests for relevant changes. Publication and deployment are separate milestones.
