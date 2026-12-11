# Security policy

## Supported versions

Security fixes go into the latest release (the `1.x` line) and the `main`
branch. Older versions are not maintained.

| Version | Supported |
| ------- | --------- |
| 1.x     | yes       |
| < 1.0   | no        |

## Reporting a vulnerability

Please report vulnerabilities privately. Do not open a public issue, pull
request or discussion for them.

1. Go to the **Security** tab of this repository.
2. Choose **Report a vulnerability** and describe what you found: what is
   affected, how to reproduce it and what you think the impact is.

If you cannot use that form, contact the maintainer,
[@Prabodh-dev](https://github.com/Prabodh-dev), through their GitHub profile and
share only that you have a security report; details can follow in a private
channel.

## What to expect

DevSphere is maintained by one person in their spare time, so these are hopes,
not promises:

- I will try to acknowledge a report within about a week.
- I will keep you updated while I look into it, and tell you if I cannot
  reproduce it or do not consider it a vulnerability.
- Once a fix is ready it is released and described in the changelog. If you
  would like to be credited, say so in your report.

Please give me a reasonable time to fix a problem before you disclose it
publicly.

## Scope

The code in this repository is in scope. Problems in a third-party dependency
are best reported to that project; tell me too if DevSphere is affected in a way
its maintainers would not know about. Findings that need a misconfigured
deployment (for example a missing `JWT_SECRET`, which the server refuses to
start without) are usually not vulnerabilities in DevSphere itself.
