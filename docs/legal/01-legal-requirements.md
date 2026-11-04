# Legal Requirements for Astalakshimi Terms of Use

**Retrieved / verified:** 3 November 2026  
**Scope:** Indian-facing online matrimony intermediary with paid memberships, ID verification, chat/interests, and third-party payments (Cashfree).  
**Disclaimer:** This is research for product and drafting guidance. It is **not legal advice**. A qualified Indian lawyer must review final Terms, Privacy Policy, and Refund Policy before launch.

---

## 1. Compliance checklist (quick view)

| Obligation | Source | Forces into Terms / product |
| --- | --- | --- |
| Publish rules, privacy policy, user agreement | IT Rules 2021 r.3(1)(a) | Dedicated `/terms` + `/privacy` |
| Quarterly user reminder of rules + penalties | IT Rules 2021 r.3(1)(c) | Product email/SMS + Terms § Changes |
| Name Grievance Officer + contact + mechanism | IT Rules 2021 r.3(2) | Terms § Grievance |
| Acknowledge grievance in 24h; resolve in 7 days | IT Rules 2021 (2026 amd.) | Terms + ops SLA |
| Takedown after court/govt order in **3 hours** | IT Rules 2021 r.3(1)(d) (2026) | Ops runbook |
| Sensitive content (nudity/morph/impersonation) action in **2 hours** | IT Rules 2021 r.3(2)(b) (2026) | Report-profile flow |
| Prohibited content list (Rule 3(1)(b)) | IT Rules 2021 | Code of conduct |
| Label / block synthetically generated information (SGI) | IT Rules 2021 (2026 amd.) | Conduct + verification |
| Matrimonial-only declaration (not dating) | MeitY advisory 06.06.2016 | Purpose clause |
| User intent + truthfulness declarations at signup | MeitY advisory 2016 | Registration / consent |
| List of accepted ID documents | MeitY advisory 2016 | Verification section |
| Warn users about fraud; unverified ≠ authenticated | MeitY advisory 2016 | Safety / disclaimer |
| Store profile-creator IP for **1 year** | MeitY advisory 2016 | Backend retention |
| DPDP notice, consent, rights, 90-day grievance | DPDP Act + Rules 2025 (phased) | Privacy Policy + Terms link |
| Masked Aadhaar only / no unlicensed Aadhaar copies | Aadhaar Act + UIDAI | Verification product + Terms |
| Clear price, validity, renewal, refund disclosure | CPA 2019 + E-Commerce Rules | Membership + Refund Policy |
| No dark patterns / subscription traps | CCPA Dark Patterns Guidelines 2023 | UX + Terms |
| Age of marriage 21 (male) / 18 (female) | PCM Act + Contract Act | Eligibility |
| Prohibit dowry solicitation | Dowry Prohibition Act | Conduct |
| GST on invoices | CGST/IGST | Payment clause |

---

## 2. Information Technology Act, 2000 & IT Rules, 2021 (as amended 2026)

### Status
- Matrimony platforms are **intermediaries** under IT Act s.2(1)(w).
- Safe-harbour under s.79 depends on due diligence under the IT Rules.
- **Amendment Rules, 2026** (G.S.R. 120(E), notified ~10 Feb 2026, effective **20 Feb 2026**) tightened timelines and added synthetically generated information (SGI) duties.

### Core due diligence that must appear in Terms
1. **Publish** rules & regulations, privacy policy, and user agreement (English or Eighth Schedule language).
2. **Inform users at least once every three months** that:
   - Non-compliance can lead to suspension/termination or content removal.
   - Users may face penalties under law for unlawful content.
   - Certain offences must be reported to authorities (BNS / BNSS / POCSO etc.).
3. **Do not host** information that falls under Rule 3(1)(b) categories (belonging to another, obscene, child-harmful, IP infringement, deceit/misinformation, impersonation, sovereignty threats, malware, unlawful, etc.).
4. **Grievance Officer** — name, contact, mechanism published prominently.
5. **Timelines (post-2026 amendment):**
   | Trigger | Deadline |
   | --- | --- |
   | Acknowledge user grievance | 24 hours |
   | Resolve ordinary grievance | **7 days** (was 15) |
   | Resolve removal request for Rule 3(1)(b) content | **36 hours** (was 72) |
   | Nudity / sexual / morphed / impersonation complaint | **2 hours** (was 24) |
   | Court order or reasoned govt intimation | **3 hours** (was 36) |
6. **SGI / deepfakes:** If the platform enables creation/modification of synthetic media, label permissible SGI and block unlawful SGI. Even if Astalakshimi does not offer AI generation tools, Terms should **prohibit** uploading deepfakes, morphs, and AI-altered photos/IDs.

### Relevant IT Act offence sections (for user warnings)
- **66C** identity theft  
- **66D** cheating by personation  
- **66E** privacy violation via images  
- **67 / 67A** obscene / sexually explicit electronic material  
- **72** breach of confidentiality by intermediaries/personnel  

### Sources
- Consolidated IT Rules PDF (MeitY, 2026 uploads): https://www.meity.gov.in/static/uploads/2026/02/550681ab908f8afb135b0ad42816a1c9.pdf  
- FAQ on 2026 amendments: https://www.meity.gov.in/static/uploads/2026/02/49d4c4b42fc2d3dce00e0fdcf7ed1389.pdf  
- PIB on SGI amendments: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2295500  

### Clauses forced into Astalakshimi Terms
- Intermediary status + electronic record (no wet signature).
- Full Rule 3(1)(b)-aligned prohibited content list.
- Grievance Officer block with SLA language.
- SGI prohibition.
- Quarterly reminder acknowledgment.
- Right to remove content / suspend accounts for non-compliance.
- Survival of IP, liability, indemnity clauses after termination.

---

## 3. MeitY Advisory on Matrimonial Websites (6 June 2016)

Still cited by MeitY in Parliament (including Lok Sabha materials into 2026) as the sector-specific advisory.

### Required / advised practices
1. Confirm user's **intent to enter into matrimonial alliance**.
2. Confirm information is **true to the best of knowledge**.
3. Collect / accept **verifiable ID and address proof**; publish a list of acceptable documents.
4. Declare the service is **strictly for matrimonial purpose, not a dating website**, and must not be used for obscene material.
5. Caution users about **fraudsters**; encourage reporting.
6. Tell users that the platform **does not authenticate** statements about profiles **unless specifically marked verified**.
7. Appoint and publish a **grievance redressal officer**.
8. Store **IP address of profile creator for one year** from activation.

### Sources
- Times of India coverage of Centre's advisory: https://timesofindia.indiatimes.com/india/matrimonial-sites-must-verify-users-with-valid-ids-centre/articleshow/52555130.cms  
- Lok Sabha / MeitY Q&A PDF referencing the 06.06.2016 advisory (via Sampoorna Matrimony static copy): http://sampoornamatrimony.com/static/documents/meity_matrimonial_advisory.pdf  

### Clauses forced into Terms
- "Strictly matrimonial / not dating" purpose clause.
- Intent + accuracy warranties at registration (including profiles created for relatives).
- Accepted ID document list + verification disclaimer.
- Fraud warning + report mechanism.
- IP retention statement (product must implement).

---

## 4. Digital Personal Data Protection Act, 2023 & DPDP Rules, 2025

### Status (as of Nov 2026)
- DPDP Rules notified **13 November 2025**.
- **Phase 2 — Consent Managers:** registration/obligations from **13 November 2026**.
- **Phase 3 — Fiduciary obligations** (notice, consent, security, breach, rights, SDF duties): from **13 May 2027**.
- Astalakshimi is a **Data Fiduciary** for member personal data.

### What Terms should do now (even before May 2027)
- Link to a standalone **Privacy Policy / notice** (Rule 3: notice must be understandable independently).
- Summarize that consent can be withdrawn with comparable ease.
- Point to how users exercise access/correction/erasure and raise grievances.
- State that processing of profile, ID, selfie, chat, payment metadata has specified purposes (matchmaking, verification, payments, safety, legal compliance).
- Promise a published grievance redressal period **not exceeding 90 days** under DPDP (distinct from IT Rules 7-day intermediary grievance for content).

### Sources
- Rule 3 notice requirements: https://www.dpdpa.in/dpdpa_rules_2025/Rule_3.htm  
- Lok Sabha AU4091 (12.08.2026) phased timeline: https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU4091_ajtbM6.pdf  
- DSCI Insight Brief on DPDP Rules: https://www.dsci.in/files/content/knowledge-centre/2025/Insight-Brief-on-DPDP-Rules.pdf  

### Product note
Privacy Policy is **out of scope for this Terms-only deliverable** but Terms must link to it and not contradict it.

---

## 5. Aadhaar Act, 2016 & UIDAI regulations

### Risk for Astalakshimi
Product currently lists **Aadhaar** among ID types (`step-verify.tsx`). UIDAI has warned that **unlicensed private entities must not collect or keep Aadhaar copies**. Safer practice:
- Accept **masked Aadhaar** (only last 4 digits visible), or
- Use UIDAI-authorised offline verification / licensed authentication, or
- Prefer Passport / PAN / DL / Voter ID without storing full Aadhaar numbers.

### Sources
- PIB UIDAI warning on photocopies / masked Aadhaar: https://www.pib.gov.in/PressReleasePage.aspx?PRID=1828797  
- UIDAI Aadhaar Act page: https://uidai.gov.in/en/aadhaar-act  
- Authentication & Offline Verification Regulations (UIDAI): https://uidai.gov.in/images/The_Aadhaar_Authentication_and_Offline_Verifications_Regulations_2021-_Clean_copy-30122025.pdf  

### Clauses forced into Terms
- Verification section: if Aadhaar is accepted, **only masked Aadhaar / authorised offline verification**; no storage of full Aadhaar number or biometrics.
- Users warrant documents are genuine and lawfully shareable.
- Platform may refuse or delete profiles that submit prohibited ID formats.

---

## 6. Consumer Protection Act, 2019; E-Commerce Rules, 2020 (+ 2026 amendments); Dark Patterns Guidelines, 2023

### Applies because
Astalakshimi sells digital memberships (Silver / Gold / Platinum) to Indian consumers via an online platform → treated as an **e-commerce entity** for paid services.

### Must disclose prominently
- Price (incl. taxes), plan features, validity.
- **Return / refund / cancellation** terms.
- Payment methods and grievance contacts.
- Auto-renewal (if any): clear disclosure, easy cancel; no silent renewal traps.
- No pre-ticked consent for purchases.

### Dark patterns (CCPA 2023)
Avoid subscription traps, drip pricing, basket sneaking, false urgency, trick questions, SaaS billing without notice.

### 2026 E-Commerce amendments (effective ~1 Jan 2027 per industry summaries)
- Consumer complaint: acknowledge **48 hours**, redress within **1 month**.
- Annual dark-pattern self-audit + compliance certificate on platform.

### Sources
- Dark Patterns Guidelines PDF (CCPA): https://consumeraffairs.nic.in/sites/default/files/The%20Guidelines%20for%20Prevention%20and%20Regulation%20of%20Dark%20Patterns%2C%202023.pdf  
- Industry summaries of E-Commerce Rule obligations (refunds, subscriptions).

### Clauses forced into Terms (per product decision)
- Membership fees **non-refundable once contacts/credits are used**.
- **Full refund within 7 days of purchase if no contacts were used** (cooling window).
- Link to dedicated Refund Policy (later).
- No assignment/transfer of membership.
- GST / invoice language.
- Cashfree as payment processor; platform not liable for gateway outages beyond refund of failed charges.

---

## 7. Other statutes that shape clauses

| Law | Relevance |
| --- | --- |
| **Indian Contract Act, 1872** | Capacity to contract; electronic acceptance |
| **Prohibition of Child Marriage Act** | Marriageable age 21♂ / 18♀ — eligibility |
| **Dowry Prohibition Act, 1961** | Ban dowry demands in profiles/chat |
| **Bharatiya Nyaya Sanhita, 2023** | Cheating, impersonation, deceitful promise to marry |
| **POCSO Act, 2012** | Zero tolerance CSAE/CSAM; mandatory reporting posture |
| **Arbitration & Conciliation Act, 1996** | Optional dispute resolution clause |
| **GST laws** | Tax on membership fees; invoice |

---

## 8. Product gaps exposed by law (follow-ups — not in this Terms task)

1. **Aadhaar uploads:** Restrict to masked Aadhaar or remove Aadhaar until UIDAI-compliant path exists.
2. **IP logging:** Capture and retain profile-creator IP for **≥ 1 year**.
3. **Quarterly compliance reminder:** Automated email/in-app notice every 3 months.
4. **Report-profile / CSAE / deepfake pipeline:** Ops capable of **2-hour** and **3-hour** SLA actions; publish reporting path in UI.
5. **Privacy Policy + Refund Policy pages:** Linked from Terms; not yet authored.
6. **Grievance Officer appointment:** Real name, email, postal address, hours (placeholders in Terms until filled).
7. **Dark-pattern self-audit process** before Jan 2027.
8. **Consent UX:** Keep Terms checkbox **unticked by default** (already the pattern at registration).

---

## 9. What a proper matrimony Terms page must contain (section map)

1. Operator identity + electronic record + acceptance  
2. Intermediary / matrimonial-only purpose  
3. Eligibility (age, capacity, natural persons)  
4. Registration & third-party profile creation (consent of subject)  
5. Verification & ID list + verification disclaimer  
6. Account security  
7. Member conduct / prohibited content / SGI / dowry / CSAE  
8. Communications (OTP, SMS, WhatsApp, interests, chat)  
9. Paid membership, payments, refund pointer, refer-and-earn  
10. Licence to content / IP  
11. Privacy pointer (DPDP)  
12. Safety, fraud warnings, reporting  
13. Suspension / termination  
14. Disclaimers, limitation of liability, indemnity  
15. Grievance Officer  
16. Governing law / jurisdiction / arbitration  
17. Changes, quarterly reminder, version / effective date  

---

## 10. Recommended companion documents (later)

| Document | Primary law driver |
| --- | --- |
| Privacy Policy / DPDP notice | DPDP Act + Rules |
| Refund & Cancellation Policy | CPA / E-Commerce Rules |
| Community / Safety Guidelines (short) | IT Rules + MeitY advisory |
| Grievance Redressal SOP (internal) | IT Rules timelines |
