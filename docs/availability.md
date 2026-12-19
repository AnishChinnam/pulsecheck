# A month of public endpoint checks

[Latest measured report](https://github.com/AnishChinnam/pulsecheck/blob/gh-pages/field-report.md)

The field study runs independently of the replay dashboard. A local macOS LaunchAgent invokes [the sampler](../scripts/field_study.py) every 900 seconds. The schedule spans 2,880 slots. Checks from a single machine depend on its network and availability. A missing interval is neither a pass nor a failure. Laptop sleep and logout can leave gaps.

Each request uses a fixed HTTPS URL and validates status 200 and a page marker in the first 512,000 bytes. It records only service key, slot, success and elapsed milliseconds in a dedicated SQLite database. No prompts, accounts, response bodies or visitor traffic are captured.

The publisher uses an authenticated GitHub CLI to refresh one Markdown file on the Pages branch at most once per elapsed day, plus the final report. Publication retries on the next invocation if GitHub is unavailable. A final scheduled invocation retires the job. Keep the DB until the run is complete.

To reproduce locally in an empty working directory, invoke the script with Python 3 without arguments on each interval. It writes a local report by default. The optional publication switch targets this portfolio repository specifically and requires write access.
