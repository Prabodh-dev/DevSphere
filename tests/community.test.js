import { describe, it, expect } from "vitest";
import { execFileSync } from "child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { parse } from "yaml";
import { toPosix } from "./helpers/paths.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const pkg = JSON.parse(read("package.json"));

const COMMUNITY_FILES = [
  "README.md",
  "LICENSE",
  "CONTRIBUTING.md",
  "CODE_OF_CONDUCT.md",
  "SECURITY.md",
  "CHANGELOG.md",
  ".github/CODEOWNERS",
  ".github/PULL_REQUEST_TEMPLATE.md",
  ".github/ISSUE_TEMPLATE/bug_report.yml",
  ".github/ISSUE_TEMPLATE/feature_request.yml",
  ".github/ISSUE_TEMPLATE/config.yml",
  ".github/workflows/release.yml",
];

describe("community files", () => {
  it.each(COMMUNITY_FILES)("include %s", (file) => {
    expect(existsSync(path.join(root, file)), file).toBe(true);
    expect(read(file).trim().length, file).toBeGreaterThan(0);
  });

  it("make the maintainer the owner of everything", () => {
    expect(read(".github/CODEOWNERS")).toMatch(/^\* @Prabodh-dev$/m);
  });

  it("turn off blank issues and point security reports to the private form", () => {
    const config = parse(read(".github/ISSUE_TEMPLATE/config.yml"));
    expect(config.blank_issues_enabled).toBe(false);
    expect(JSON.stringify(config.contact_links)).toContain(
      "security/advisories/new"
    );
  });

  it("have issue forms with the fields a report needs", () => {
    for (const name of ["bug_report", "feature_request"]) {
      const form = parse(read(`.github/ISSUE_TEMPLATE/${name}.yml`));
      expect(form.name, name).toBeTruthy();
      expect(form.description, name).toBeTruthy();
      const required = form.body.filter((item) => item.validations?.required);
      expect(required.length, name).toBeGreaterThan(0);
    }
  });

  it("send security reports to private reporting, not to public issues", () => {
    const security = read("SECURITY.md");
    expect(security).toContain("Report a vulnerability");
    expect(security).toMatch(/do not open a public issue/i);
    // No email address anywhere in the community files.
    for (const file of COMMUNITY_FILES.filter((f) => f.endsWith(".md"))) {
      const addresses = read(file).match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi) ?? [];
      expect(
        addresses.filter(
          (address) => !/@example\.(com|test|org)$/i.test(address)
        ),
        file
      ).toEqual([]);
    }
  });
});

// "#some-heading" anchors, the way GitHub makes them.
const slug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
const anchorsOf = (text) =>
  [...text.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => slug(m[1]));

function markdownFiles(dir) {
  return readdirSync(path.join(root, dir)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(path.join(root, rel)).isDirectory()
      ? markdownFiles(rel)
      : rel.endsWith(".md")
        ? [rel]
        : [];
  });
}

describe("links in the documentation", () => {
  const files = [
    "README.md",
    "CONTRIBUTING.md",
    "SECURITY.md",
    "CODE_OF_CONDUCT.md",
    "CHANGELOG.md",
    ...markdownFiles("docs"),
  ];

  it.each(files)("%s only has relative links that resolve", (file) => {
    const text = read(file).replace(/```[\s\S]*?```/g, "");
    const broken = [];
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:)/.test(target)) continue;
      const [filePart, fragment] = target.split("#");
      const resolved = filePart
        ? path.join(root, path.dirname(file), filePart)
        : path.join(root, file);
      if (!existsSync(resolved)) {
        broken.push(target);
      } else if (fragment && statSync(resolved).isFile()) {
        if (!anchorsOf(readFileSync(resolved, "utf8")).includes(fragment)) {
          broken.push(target);
        }
      }
    }
    expect(broken, file).toEqual([]);
  });

  it("README links to the community files and the guides", () => {
    const readme = read("README.md");
    for (const link of [
      "CONTRIBUTING.md",
      "SECURITY.md",
      "LICENSE",
      "CODE_OF_CONDUCT.md",
      "docs/architecture.md",
      "docs/socket-events.md",
    ]) {
      expect(readme, link).toContain(`](${link})`);
    }
  });

  it("README badges point at this repository", () => {
    const readme = read("README.md");
    expect(readme).toContain(
      "github.com/Prabodh-dev/DevSphere/actions/workflows/ci.yml/badge.svg"
    );
    expect(readme).toContain(
      "github.com/Prabodh-dev/DevSphere/actions/workflows/codeql.yml/badge.svg"
    );
    expect(readme).toContain(
      "img.shields.io/github/license/Prabodh-dev/DevSphere"
    );
  });
});

describe("package metadata", () => {
  it("is MIT licensed, like the LICENSE file", () => {
    expect(pkg.license).toBe("MIT");
    const license = read("LICENSE");
    expect(license).toMatch(/^MIT License/);
    expect(license).toMatch(/^Copyright \(c\) \d{4} Prabodh-dev$/m);
  });

  it("points at the repository", () => {
    expect(pkg.repository.url).toContain("github.com/Prabodh-dev/DevSphere");
    expect(pkg.bugs.url).toContain("github.com/Prabodh-dev/DevSphere/issues");
    expect(pkg.homepage).toContain("github.com/Prabodh-dev/DevSphere");
    expect(pkg.keywords.length).toBeGreaterThanOrEqual(5);
    expect(pkg.engines.node).toBeTruthy();
  });

  it("has a version that matches the top CHANGELOG entry and the release notes", () => {
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+$/);
    const top = read("CHANGELOG.md").match(/^## \[?(\d+\.\d+\.\d+)\]?/m)?.[1];
    expect(top).toBe(pkg.version);
    expect(
      existsSync(path.join(root, `docs/releases/v${pkg.version}.md`))
    ).toBe(true);
  });

  it("keeps the changelog's Unreleased section above the newest release", () => {
    const changelog = read("CHANGELOG.md");
    expect(changelog.indexOf("## Unreleased")).toBeGreaterThan(-1);
    expect(changelog.indexOf("## Unreleased")).toBeLessThan(
      changelog.search(/^## \[?\d+\.\d+\.\d+/m)
    );
  });
});

describe("workflows", () => {
  const workflows = readdirSync(path.join(root, ".github/workflows")).filter(
    (name) => name.endsWith(".yml")
  );

  it("find the workflow files", () => {
    expect(workflows).toEqual(
      expect.arrayContaining(["ci.yml", "codeql.yml", "release.yml"])
    );
  });

  it.each(workflows)("%s pins every action to a full commit SHA", (name) => {
    const lines = read(`.github/workflows/${name}`)
      .split("\n")
      .filter((line) => /^\s*-?\s*uses:/.test(line));
    expect(lines.length).toBeGreaterThan(0);
    const unpinned = lines.filter(
      (line) => !/uses:\s*[^@\s]+@[0-9a-f]{40}(\s|$)/.test(line)
    );
    expect(unpinned).toEqual([]);
  });

  it.each(workflows)("%s is valid YAML with limited permissions", (name) => {
    const workflow = parse(read(`.github/workflows/${name}`));
    expect(workflow.jobs).toBeTruthy();
    expect(workflow.permissions?.contents).toBe("read");
  });

  describe("release.yml", () => {
    const release = parse(read(".github/workflows/release.yml"));
    const ci = parse(read(".github/workflows/ci.yml"));

    it("runs on version tags only", () => {
      expect(Object.keys(release.on)).toEqual(["push"]);
      expect(release.on.push.tags).toEqual(["v*.*.*"]);
      expect(release.on.push.branches).toBeUndefined();
    });

    it("checks the tag against package.json before anything else", () => {
      const steps = release.jobs.test.steps;
      const check = steps.find((step) =>
        /GITHUB_REF_NAME/.test(step.run ?? "")
      );
      expect(check).toBeTruthy();
      expect(check.run).toContain("package.json");
      expect(steps.indexOf(check)).toBeLessThan(
        steps.findIndex((step) => /pnpm install/.test(step.run ?? ""))
      );
    });

    it("runs lint and the tests with the same services as CI", () => {
      const commands = release.jobs.test.steps.map((step) => step.run ?? "");
      expect(commands).toContain("pnpm install --frozen-lockfile");
      expect(commands).toContain("pnpm lint");
      expect(commands).toContain("pnpm test");
      for (const name of ["mongo", "redis"]) {
        expect(release.jobs.test.services[name].image).toBe(
          ci.jobs.test.services[name].image
        );
      }
      expect(release.jobs.test.env).toEqual(ci.jobs.test.env);
    });

    it("publishes only after the tests, with minimal permissions", () => {
      const publish = release.jobs.publish;
      expect(publish.needs).toBe("test");
      expect(publish.permissions).toEqual({
        contents: "read",
        packages: "write",
      });
      // Nothing else asks for more than read access.
      expect(release.jobs.test.permissions).toBeUndefined();
    });

    it("builds both platforms and tags the image from the git tag", () => {
      const steps = release.jobs.publish.steps;
      const meta = steps.find((step) =>
        step.uses?.startsWith("docker/metadata-action")
      );
      expect(meta.with.images).toBe("ghcr.io/prabodh-dev/devsphere");
      expect(meta.with.tags).toContain("type=semver,pattern={{version}}");
      const build = steps.find((step) =>
        step.uses?.startsWith("docker/build-push-action")
      );
      expect(build.with.platforms).toBe("linux/amd64,linux/arm64");
      expect(build.with.push).toBe(true);
      expect(build.with.labels).toContain("steps.meta.outputs.labels");
    });
  });
});

describe("repository hygiene", () => {
  const tracked = execFileSync("git", ["ls-files"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)
    .map(toPosix)
    .filter(
      (file) =>
        existsSync(path.join(root, file)) &&
        file !== "pnpm-lock.yaml" &&
        !/\.(png|jpe?g|gif|ico|woff2?)$/i.test(file)
    );

  it("lists the files to scan", () => {
    expect(tracked.length).toBeGreaterThan(100);
  });

  it("does not name tools that write code, or their makers", () => {
    // The pattern is written in pieces so that this file does not match it.
    const pattern = new RegExp(
      [
        "clau" + "de",
        "anthro" + "pic",
        "co-authored" + "-by",
        "generated " + "with",
      ].join("|"),
      "i"
    );
    const offenders = tracked.filter((file) =>
      pattern.test(readFileSync(path.join(root, file), "utf8"))
    );
    expect(offenders).toEqual([]);
  });

  it("has no real-looking credentials or personal email addresses", () => {
    const credentials =
      /AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|xox[abp]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|mongodb(\+srv)?:\/\/[^\s:@/]+:[^\s@]+@(?!localhost|127\.0\.0\.1)/;
    const email = /[\w.+-]+@([\w-]+\.)+[a-z]{2,}/gi;
    const fine = /@(example\.(com|test|org)|users\.noreply\.github\.com)$/i;
    const offenders = [];
    for (const file of tracked) {
      const text = readFileSync(path.join(root, file), "utf8");
      if (credentials.test(text)) offenders.push(`${file}: credential`);
      for (const match of text.match(email) ?? []) {
        // Files that are named like an address (such as a scoped package or
        // a decorator) are not email addresses.
        if (!fine.test(match) && !/^@/.test(match)) {
          offenders.push(`${file}: ${match}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps .env out of the repository", () => {
    expect(tracked.filter((file) => /(^|\/)\.env$/.test(file))).toEqual([]);
  });
});
