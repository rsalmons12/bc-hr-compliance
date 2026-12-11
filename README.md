# BC HR & Compliance client portal

A secure portal at **https://bchrfiles.com** for BC HR & Compliance and its client companies.

**Who uses it**

| Role | Can do |
|---|---|
| **BC HR admin** (you) | Everything, for every client company. Only admins can see full SSNs and bank numbers, and every view is logged. |
| **Manager** (agency management) | Everything for their own agency: employees and onboarding, credential expiry, and agency compliance (state licenses, Department of Health revisions, plant & business documents, policies & procedures). |
| **Employee** | Complete onboarding, keep their licenses up to date, sign documents, report concerns. |

**Employee onboarding:** you (or their manager) create each employee's login with a temporary password and send it to them. On first sign-in they choose their own password and complete:
1. Personal details: legal name, date of birth, address, emergency contact
2. Education: highest level, school, with optional diploma uploads
3. Licenses and certifications: uploads with numbers and expiry dates
4. Direct deposit and SSN: encrypted, with the routing number checked
5. Signing documents (PDFs signed by typed name) and acknowledging policies
6. Review and submit, after which a manager or admin approves it or requests changes

**Agency compliance (managers and BC HR only):**
- **State licenses:** type, number, issuing agency, state, start and expiration dates, with attachments
- **License revisions:** corrections requested by the Department of Health, tracked through open, in progress, submitted, accepted and closed, with due dates, the agency's letters and plans of correction
- **Plant & business:** business formation (articles, operating agreement, Secretary of State registration, good standing), IRS EIN / SS-4, ownership structure and disclosures, insurance, plus facility certificates (occupancy, fire, HVAC, elevator, boiler, generator…), with expiration or renewal dates
- **Policies & procedures:** manuals and plans, with version and next-review date

Every attachment version is kept and every change is logged (who, what, when). Managers can archive superseded items but cannot delete; only BC HR admins can.

**Positions and job descriptions:**
- Each agency has its own positions with full job descriptions, managed on the **Positions** page.
- You choose a person's position when you create their login, or later on their file.
- During onboarding the employee reads and signs their job description by typed name; their supervisor then countersigns. The signed copy keeps the exact text that was signed and can be printed or saved as PDF.

**Background check and drug screening:**
- **Background check** (e.g. NJ fingerprinting through IdentoGO): a required onboarding step. Set each agency's scheduling link, service code, case number and who pays under **Client companies → Background check settings**. The employee books it and enters the appointment; managers and BC HR record the result.
- **Drug screening:** performed by the manager or BC HR and documented on the employee's file (type, date collected, result, result document). The employee can see their results on their dashboard but cannot enter anything.
- Onboarding cannot be approved until the background check is cleared and a negative drug screen is on file.

**TB, measles and rubella screening:** mandatory for every employee. Employees either upload a result from the past 12 months or book a test the agency pays for (CVS MinuteClinic TB testing, and titer/immunity testing for measles and rubella); set each agency's booking link under **Client companies → TB, measles & rubella settings**. Staff record the results (TB negative, measles and rubella immune), valid for 12 months.

**Resume and employment verification:** employees upload a resume and list previous employers (employer, job title, phone, dates, full-time / part-time) during onboarding, or confirm they have none. On the employee's file, the agency records each verification: the person spoken to (name, title, phone), the dates and full-time / part-time status confirmed, the date verified, the outcome (verified, unable to verify, discrepancy) and notes; the database records who verified it. Onboarding cannot be approved until the resume is uploaded and every employer has an outcome.

**Initial orientation:** a default list of 42 orientation topics applies to every agency (BC HR admins manage it); each agency can switch off defaults that do not apply and add its own on the **Orientation** page. Employees tick each topic as it is covered and sign; the trainer or manager countersigns on the employee's file. Onboarding cannot be approved without both signatures.

**Mandatory screenings:** background check, drug screen, TB, measles and rubella are required for every employee. Employees see a **Required screenings** checklist on their dashboard and a **Background check & screenings** page; managers and BC HR see everyone's status on the **Screenings** page. Onboarding cannot be approved until all are cleared.

**Training:**
- Modules with lesson text, an optional YouTube / Vimeo video and PDF, and a multiple-choice quiz with a pass mark. A module can be for every agency (BC HR admins) or one agency (that agency's managers too).
- Employees take modules in the portal. Quizzes are graded in the database, so answers can't be read from the browser. Passing records the score, date and renewal date, with a printable certificate.
- Training completed elsewhere (CPR, BLS, in-services) can be recorded with the certificate, by the employee or their manager.
- A status grid shows who is complete, due or expired for each required module.

**Also included:** expiring-credential tracking, company files, a compliance checklist, and confidential complaints.

**How it works:** GitHub Pages hosts the site. Supabase handles logins, data and files. The rules in `supabase/*.sql` run inside the database, so nobody can get around them from the browser.

## Files

| File | What it is |
|---|---|
| `index.html`, `app.js`, `onboarding.js`, `positions.js`, `health.js`, `employment.js`, `orientation.js`, `compliance.js`, `training.js`, `people.js`, `styles.css` | The portal |
| `config.js` | Supabase project URL and publishable key |
| `supabase/schema.sql` | Step 1 database setup |
| `supabase/002_onboarding.sql` | Step 2 database setup (roles, onboarding, encryption) |
| `supabase/003_agency_compliance.sql` | Step 3 database setup (agency compliance) |
| `supabase/004_training.sql` | Step 4 database setup (training) |
| `supabase/005_training_library.sql` | Optional: 17 starter training modules with draft lessons and quizzes |
| `supabase/006_positions_drug_screening.sql` | Step 6: positions, job description sign-off and drug screening |
| `supabase/007_health_screening.sql` | Step 7: TB and measles screening |
| `supabase/008_rubella.sql` | Step 8: adds rubella |
| `supabase/009_background_checks.sql` | Step 9: separates the background check from drug screening |
| `supabase/010_employment_history.sql` | Step 10: resume, work history and employment verification |
| `supabase/011_orientation.sql` | Step 11: orientation checklist and sign-off |
| `supabase/functions/invite-user/index.ts` | Server function that creates logins |
| `brand/` | Logo files |

## One-time setup in Supabase

1. **Create a project.** At https://supabase.com/dashboard, click **New project** and name it e.g. `bc-hr-portal`. Save the database password somewhere safe.
2. **Create the database.** Open **SQL Editor**, click **New query**, paste all of `supabase/schema.sql`, and click **Run**. It should say "Success".
3. **Turn off public sign-up.** Go to **Authentication → Sign In / Providers** and switch off **Allow new users to sign up**. Only people you add can get in.
4. **Set the website address.** Go to **Authentication → URL Configuration**:
   - Site URL: `https://bchrfiles.com`
   - Redirect URLs: add `https://bchrfiles.com/**`
5. **Connect the portal.** Go to **Project Settings → API Keys** (or click **Connect** at the top). Copy the **Project URL** and the **publishable** key (it starts with `sb_publishable_`; older projects call it the `anon` key) into `config.js`.
   - **Never** put the `secret` or `service_role` key in this repository.
6. **Make yourself admin.**
   - Go to **Authentication → Users → Add user → Create new user**. Enter your email and a password, and tick **Auto Confirm User**.
   - In **SQL Editor**, run (with your email):
     ```sql
     update public.profiles set role = 'admin' where email = 'your@email.com';
     ```
   - Sign in at https://bchrfiles.com.

## Upgrade: employee onboarding (run once)

1. **Database.** In **SQL Editor → New query**, paste all of `supabase/002_onboarding.sql` and click **Run**. Existing client users become **managers**. Then do the same with `supabase/003_agency_compliance.sql`, then `supabase/004_training.sql`. Run them in that order, each once. Optionally run `supabase/005_training_library.sql` afterwards to add the starter training library (created inactive for review). Then run `supabase/006_positions_drug_screening.sql`, then `supabase/007_health_screening.sql`, then `supabase/008_rubella.sql`, then `supabase/009_background_checks.sql`, then `supabase/010_employment_history.sql`, then `supabase/011_orientation.sql`.

**This repository is public.** Keep client-specific data (job descriptions, addresses, codes) out of it: load it through the portal, or run a private SQL file in Supabase without committing it.
2. **Create-login function** (required for the **Users** page).
   - Go to **Edge Functions → Deploy a new function → Via Editor**.
   - Name it exactly `invite-user`, replace the sample code with `supabase/functions/invite-user/index.ts`, and click **Deploy**.
   - Then open the function's **Details / Settings** and turn **off** **Verify JWT**. The function checks who is calling it itself.
   - If you deployed an earlier version, paste the new code over it and deploy again.
   - If Supabase gives the function a different name (for example `rapid-service`), set `inviteFunction` in `config.js` to that name.

## Optional: set up emails

Not needed to add people: you create logins and send the details yourself. Set this up only if you want the portal's **Forgot password** link to work for your clients. Resend is free for up to 3,000 emails a month:

1. Sign up at https://resend.com, then go to **Domains → Add domain** and enter `bchrfiles.com`.
2. Add the DNS records Resend shows you in Cloudflare (**DNS → Records**). Resend can do this for you with its **Sign in to Cloudflare** button.
3. In Resend, create an **API key**.
4. In Supabase, go to **Authentication → Emails → SMTP Settings**, turn on **Enable custom SMTP**, and enter:
   - Sender email: `noreply@bchrfiles.com`, Sender name: `BC HR & Compliance`
   - Host: `smtp.resend.com`, Port: `465`, Username: `resend`, Password: your Resend API key
5. Optional: under **Authentication → Emails → Templates → Invite user**, edit the wording of the invite email.

## Adding a client

1. In the portal, go to **Client companies** and add the agency.
2. Go to **Users → Add a person**. Enter the email and name, choose the role (**Manager** for agency management, **Employee** for staff) and the company, and keep or change the temporary password.
3. Click **Create login**, then **Copy message** and send it to them by text or email. They choose their own password when they first sign in.
4. Managers can add their own agency's employees the same way.
5. Under **Documents to sign**, upload the PDFs every new hire must sign (offer letter, W-4, I-9, handbook acknowledgement…).

Adding someone who already has a login only updates their role and company; it does not change their password. Resetting a forgotten password from the portal is not built yet.

## Domain (already done)

The domain is managed in Cloudflare, with DNS set to **DNS only** (grey cloud):

| Type | Name | Value |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | rsalmons12.github.io |
