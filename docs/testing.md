# Testing, Coverage, and Automated QA Checks

This document describes the testing procedures, code coverage requirements, and automated Quality Assurance (QA) checks for the StreamHUD project.

---

## 1. Automated Testing & CI/CD Pipeline

The project uses GitLab CI to automatically run quality gates on every commit and Merge Request. The pipeline ensures that the application is linted, builds successfully, passes all tests, and satisfies security audits.

### Pipeline Structure
Our GitLab CI configuration (`.gitlab-ci.yml`) runs the following checks:
1. **Lint** — Static code analysis for both Frontend and Backend.
2. **Build** — Verifies that frontend assets compile and backend dependencies install without issues.
3. **Tests & Coverage** — Runs automated unit and integration tests.
4. **Additional QA Check (Dependency Audit)** — Scans project dependencies for known security vulnerabilities.

### Why Dependency Audit Matters as a QA Check
We have chosen **Dependency Audit** as our additional QA check. In modern software development, a large portion of the codebase relies on third-party packages. Automated dependency auditing (using `npm audit` for Frontend and `pip-audit` or `safety` for Backend) allows us to detect known vulnerabilities (CVEs) before they reach production. This significantly reduces the attack surface and ensures software supply chain security.

---

## 2. Running Tests Locally

### Backend Tests & Coverage
To run backend unit and integration tests locally and generate a coverage report:
```bash
cd backend
source venv/bin/activate
pip install -r requirements-dev.txt

# Run pytest with coverage reporting
pytest --cov=app --cov-report=term-missing