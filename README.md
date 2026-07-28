# SAMADHANAM — CAG Help Desk Portal

A query / grievance help-desk for the Comptroller & Auditor General of India, built by
CoEFA Hyderabad. Departments raise a query on a public form; it is routed to one of the
ten subject groups, where Group Officials (SAOs/AAOs) resolve it or escalate up the chain
**Group Official → Higher Officials → DG**.

Stack: **Express + MySQL/MariaDB** (backend) and **React + Vite** (frontend). This project
was built on the Pratit Desk architecture, rebranded and adapted for the CAG help-desk
workflow.

---

## Prerequisites

- Node.js 18+ (tested on Node 22)
- MySQL 8 or MariaDB 10.4+
- A Gmail account (`coefa.cag@gmail.com`) with an **App Password** for outgoing email

---

## 1. Backend setup

```bash
cd backend
npm install
```

Edit `backend/.env`:

```
DB_HOST=127.0.0.1        # use 127.0.0.1 (not "localhost") to avoid IPv6 resolution issues
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=samadhanam_db

JWT_SECRET=<put-a-long-random-string-here>

GMAIL_USER=coefa.cag@gmail.com
GMAIL_PASS=<16-char-google-app-password>   # required for OTP / notification emails to actually send

# While set, EVERY outbound email (acks, group alerts, OTPs, escalations) is
# redirected to this single inbox. Blank it out to send to real recipients later.
MAIL_OVERRIDE=coefa.cag@gmail.com

PORT=5001
CLIENT_URL=http://localhost:5173
```

Create the schema, run all migrations, and seed starting data in one command:

```bash
npm run setup-all
```

Start the API:

```bash
npm run dev      # or: npm start
```

The API runs on `http://localhost:5001`.

## 2. Frontend setup

```bash
cd frontend
npm install
npm run dev
```

The app runs on `http://localhost:5173`.

---

## Logins seeded by `npm run seed`

| Who | Username | Password | OTP on login? |
|-----|----------|----------|---------------|
| Super Admin | `superadmin` | `SuperAdmin@2026` | No |
| DG (Director General) | `dg` | `DG@2026` | No |
| Higher Official 1 | `ho1@cag.gov.in` | `Samadhanam@2026` | Yes |
| Higher Official 2 | `ho2@cag.gov.in` | `Samadhanam@2026` | Yes |

Change all passwords after first login. While `MAIL_OVERRIDE` is set, login OTPs for the
Higher Officials arrive at `coefa.cag@gmail.com`.

The **ten subject groups have no members yet** — add the four SAOs/AAOs per group from
**Super Admin → User Management** (assign each to the relevant group, role "Group Official").
You can also create a second Super Admin there.

---

## How the pieces map to the workflow

- **Query form dropdown** — the "Select Group / Category" field is populated **live** from
  the groups table. Add or remove a group in **Super Admin → Group Management** and the form
  dropdown updates automatically; the querist's choice becomes the group the ticket is
  assigned to. Ticket numbers are `SMD-G{n}-####`, where `n` is the group's position.
- **Escalation** — Group Official escalates to **Higher Officials**; Higher Officials resolve,
  reassign to the correct group, or escalate to the **DG**; the DG is the final tier. This is
  driven entirely by role settings in **Super Admin → Roles**, so it can be adjusted later.
- **Knowledge Corner** — upload circulars/PDFs from **Super Admin → Knowledge Corner**. The
  ten group names are offered as ready-made categories; add files whenever you like.
- **Email** — every notification currently goes to `coefa.cag@gmail.com` (see `MAIL_OVERRIDE`).

---

## The ten groups

1. Recruitment, Promotion, Postings & Transfers
2. Pay, Pension, GPF, NPS & Advances
3. Leave, Ex India Travel & Passport
4. Training & Capacity Building
5. Medical & CGHS
6. Disciplinary & Vigilance
7. Legal
8. Works, Estate & Transport
9. Procurement, GFR & Budget
10. Miscellaneous / Others

Plus an internal **Higher Officials** escalation group (hidden from the query form).

---

## Going to production (later)

- Set a strong `JWT_SECRET` and real MySQL credentials.
- Set `MAIL_OVERRIDE=` (blank) so emails go to real querists and staff.
- Replace the dummy Higher Officials and add real group members.
- Build the frontend with `npm run build` and serve `frontend/dist` behind Nginx; point the
  API's `CLIENT_URL` at the deployed frontend origin.

---

Developed by CoEFA Hyderabad · Comptroller & Auditor General of India.
