# Company skills registry starter

Copy this folder into a new Git repository and run the release cycle with `mess-skills` v0.1.0.

The policy file is `skills-policy.yaml`, the default name `mess-skills` reads. A file named only `policy.yaml` is not picked up unless you pass `--policy policy.yaml`.

## 10 minute path

1. Copy the folder:

```sh
cp -a examples/company-starter/. /path/to/company-skills/
cd /path/to/company-skills
```

2. Install the released binary:

```sh
curl -fsSL -o /tmp/install-mess-skills.sh https://raw.githubusercontent.com/mess-systems/skills-registry/v0.1.0/scripts/install-mess-skills.sh
bash /tmp/install-mess-skills.sh "$HOME/.local/bin"
export PATH="$HOME/.local/bin:$PATH"
```

3. Validate, build, sign with a local key, and generate delivery files:

```sh
mess-skills validate
mess-skills keygen --out keys
mess-skills build --repository https://github.com/example-org/company-skills --commit "$(git rev-parse HEAD 2>/dev/null || echo local)"
mess-skills sign --key keys/signing-key.pem
mess-skills verify --trust trust.json
mess-skills gen --trust trust.json --git-base https://github.com/example-org
mess-skills catalog --trust trust.json
mess-skills report --repo . --registry registry
```

4. Put the workflow in place. `.github/workflows/skills-ci.yml` installs `mess-skills` v0.1.0, runs `report` on pull requests, and on a signed tag `<namespace>/<skill>/v<semver>` builds, signs, commits `registry/`, pushes marketplaces and publishes the catalogue to GitHub Pages.

5. Create the release tag:

```sh
git tag -s example/hello/v1.0.0 -m "Release example/hello 1.0.0"
git push origin example/hello/v1.0.0
```

Replace `example-org`, create the marketplace repositories, set `MARKETPLACE_TOKEN`, and enable GitHub Pages. Client setup is in [`docs/clients.md`](../../docs/clients.md).

## Signing modes

The included workflow (`.github/workflows/skills-ci.yml`) signs **keyless** with Sigstore (`mess-skills sign --keyless`, using the GitHub Actions OIDC token). The included `trust.json` trusts that keyless identity for `example-org/company-skills`:

```json
{
  "keys": ["keys/signing-key.pub.pem"],
  "keyless": [
    {
      "issuer": "https://token.actions.githubusercontent.com",
      "identity": "https://github.com/example-org/company-skills/.github/workflows/skills-ci.yml@refs/heads/main"
    }
  ]
}
```

Update the `identity` URL to match your repository and workflow path, or verification will reject the release.

**Own-key alternative** (closed networks, Forgejo, or anywhere without Sigstore OIDC): generate a key pair with `mess-skills keygen --out keys`, change the workflow step from `mess-skills sign --keyless` to `mess-skills sign --key keys/signing-key.pem` (store the private key as a CI secret, not in the repository), and keep only the `keys` entry in `trust.json` pointing at `keys/signing-key.pub.pem`. Remove the `keyless` block.
