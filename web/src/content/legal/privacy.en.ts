export default String.raw`# Privacy Policy

*Last updated: {{lastUpdated}}*

## 1. Who we are
Biomama Care is operated by **{{legalName}}**, {{address}}, Ireland. We are responsible for deciding why and how your personal data are processed (the data controller). For privacy requests, contact **{{privacyEmail}}**.

## 2. Information we use
| Category | Examples |
|---|---|
| Account | A username or alias, language, password hash and a one-time recovery-code hash for new client accounts; name, email, optional telephone number and email verification status may remain for existing email-based accounts |
| Booking | Service selected, appointment time, request/confirmation status, quoted price, booking reference and appointment-scoped contact telephone number, stored encrypted |
| Preferences and choices | Privacy notice version, terms acceptance and applicable consent records |
| Security and technical | Session and one-time token hashes, security events, pseudonymous abuse-prevention counters based on login identifiers and, where available, IP addresses, and information that hosting providers may record |
| Communications | Messages and associated contact information you choose to share through email, WhatsApp or Instagram. In the proposed booking flow, authorised staff use the booking reference and the verified conversation contact to match and confirm a pending request. [PENDING: CONFIRM AND DOCUMENT THE CONTACT VERIFICATION, AUTHORISATION, USE AND RETENTION PROCESS.] |

An alias does not make your account anonymous: we can associate it with your appointments and other records. Please choose an alias that avoids identifying you or your child.

The type of service you book may reveal information about your or your baby's health. That information requires additional protection. Do not send medical histories, photographs of children, or clinical records through this website or social-media direct messages. [PENDING: CONFIRM WHAT DATA IS COLLECTED DURING CONSULTATIONS, AND THE SEPARATE SECURE PROCESS AND NOTICE FOR ANY CLINICAL OR CHILD DATA.]

## 3. Purposes and legal bases
| Purpose | Legal basis under the GDPR |
|---|---|
| Manage an account and take steps at your request to book and deliver a service | Article 6(1)(b), contract or steps before a contract |
| Necessary account, booking or verification communications | Article 6(1)(b), where necessary; [PENDING: CONFIRM THE BASIS AND SEPARATE CHOICES FOR OPTIONAL WHATSAPP COMMUNICATION AND ANY HEALTH-DATA IMPLICATIONS.] |
| Protect accounts, prevent abuse, keep relevant security records and defend legal rights | Article 6(1)(f), our legitimate interests in security and legal protection, subject to your rights and an assessment of those interests |
| Comply with applicable legal and tax duties | Article 6(1)(c), legal obligation |

Reading this notice is not an agreement to optional marketing or to the handling of health information. No marketing or health data consent is inferred merely from signing up. We separately ask for explicit consent to process health information that may be inferred from the service you select to arrange your appointment (Article 9(2)(a)). [PENDING: ADVISER MUST CONFIRM THAT EXPLICIT CONSENT IS APPROPRIATE, FREELY GIVEN AND EFFECTIVE FOR THIS SERVICE, INCLUDING ANY OTHER APPLICABLE ARTICLE 9 CONDITION.]

If you do not consent, you cannot make that online booking. You may contact {{contactEmail}} without sending sensitive details to discuss an alternative arrangement. To withdraw health data consent, contact {{privacyEmail}}. Withdrawal does not affect lawful processing before withdrawal; we will stop processing on that consent basis, unless another applicable legal ground and any required Article 9 condition permit further retention or processing. [PENDING: CONFIRM THE PRACTICAL ALTERNATIVE, WITHDRAWAL AND ERASURE PROCESS AND EFFECT ON APPOINTMENTS.]

New client accounts are intended to use a username or alias and a password, without a full legal name, email or telephone number at registration. Keep your one-time recovery code privately; do not send it to us or anyone else. Existing email-based accounts can continue to use their established sign-in and recovery process. In the proposed online booking flow, you will provide the chosen service, appointment time and a contact telephone number with country code. The number is required to match the pending request and coordinate confirmation, and is stored against that particular appointment, not added to your general account profile. [PENDING: VALIDATE THAT A REQUIRED TELEPHONE NUMBER IS NECESSARY AND PROPORTIONATE, CONFIRM THE CONSEQUENCES OF NOT PROVIDING IT AND OFFER AN APPROPRIATE ALTERNATIVE.]

After requesting an appointment, an optional link may open WhatsApp with the booking reference and contact number you entered in the draft message. Those values are included in the external link and disclosed to WhatsApp when you open it, even if you do not send the draft. The website does not send the message automatically, and opening WhatsApp is not consent to marketing. A request remains pending until an authorised staff member matches and verifies the contact and confirms the appointment in the system. Do not include health information, photographs or other sensitive details. Authorised staff should remove the contact from the individual appointment when no longer needed. [PENDING: AGREE A NON-WHATSAPP ALTERNATIVE, CONFIRM HOW CONTACT IS VERIFIED AND MATCHED TO THE APPOINTMENT, THE BASIS AND CHOICES FOR DAY-OF-APPOINTMENT CONTACT, AND HOW A CLIENT CAN STOP CONTACT.]

## 4. Who receives information
Access within Biomama Care is limited to people who need the information for their work. The website uses the following types of service providers:
- Hosting and application infrastructure: Netlify, for delivering the site.
- Database hosting: Neon, for storing accounts and appointments.
- Calendar and internal reminders: Google Calendar, when connected, receives generic busy-event details and confirmed appointment times. The planned reminder emails at the start of the working day go to the authorised business account, not clients. They should provide only generic event information and a link to the secure administrator portal; no client names, telephone numbers, service descriptions or health information. Access to client data requires authenticated administrator access.
- Transactional email: Resend, when configured, for verification and password reset messages for existing email-based accounts. New username-based accounts are not intended to require email verification or email password recovery.
- External communications: if you elect to open WhatsApp or contact us via Instagram, the provider may process information under its own notice. These links do not embed social feeds or tracking pixels. Contact made voluntarily through WhatsApp may reveal your phone number and profile to the business and provider; a staff member may manually send a neutral appointment reminder where the approved conditions are met. There is no automatic WhatsApp sending or marketing enrolment in the proposed workflow.
- Public authorities and professional advisers, only where disclosure is justified or legally required.

[PENDING: CONFIRM ACTUAL PROVIDERS, THEIR ROLES, DATA CATEGORIES, REGIONS, AGREEMENTS AND ANY OTHER RECIPIENTS SUCH AS THE BUSINESS EMAIL SERVICE.] Card payments are not collected through the running booking code. This notice must be updated before enabling online payment or marketing.

## 5. International transfers
Hosting a database in Europe does not guarantee that every provider, backup, support access or subprocessor remains in the European Economic Area (EEA). [PENDING: SPECIFY ACTUAL COUNTRIES AND APPLICABLE TRANSFER MECHANISMS, INCLUDING ANY ADEQUACY DECISION OR APPROPRIATE SAFEGUARDS AND HOW TO OBTAIN A COPY.] Contact {{privacyEmail}} for questions about transfers.

## 6. Retention
We retain data only for as long as justified by the relevant purpose and any legal retention duty.
- Account and booking information: [PENDING: CONFIRM ACTIVE AND AFTER-CLOSURE RETENTION PERIODS.]
- Health-related or consultation records: [PENDING: CONFIRM WHETHER COLLECTED, THE RETENTION PERIOD AND RULES.]
- Verification/reset tokens, recovery-code hashes, sessions, consent and security records: [PENDING: DEFINE RETENTION AND SCHEDULED DELETION; EXPIRY ALONE DOES NOT REMOVE DATABASE ROWS.]
- Communications (including any contact number, WhatsApp history and internal reminder emails), financial records, provider logs and backups: [PENDING: CONFIRM PERIODS OR CRITERIA, LEGAL REQUIREMENTS AND BACKUP DELETION CYCLE.]

The abuse-prevention counters use keyed hashes in 15-minute time windows. These counters are still treated as personal data. Their operational deletion schedule must be ensured before launch.

## 7. Your choices and rights
You may request access, correction, erasure, restriction or portability of personal data, and object to processing based on legitimate interests, where the legal conditions for each right are met. Where processing relies on consent, you may withdraw it at any time. Contact {{privacyEmail}}. We normally respond within one month; we may extend that period by up to two further months where allowed by the GDPR, and will explain any extension within the initial month.

You may lodge a complaint with the Irish [Data Protection Commission](https://www.dataprotection.ie/) or your competent data protection supervisory authority.

We may need proportionate information to verify a request is yours. We will not ask for your password or one-time recovery code. [PENDING: AGREE A SECURE IDENTITY-VERIFICATION AND RIGHTS-REQUEST PROCESS FOR ALIAS ACCOUNTS, INCLUDING IF THE CLIENT HAS LOST ACCESS OR THE RECOVERY CODE.]

We do not make decisions about you based solely on automated processing with legal or similarly significant effects.

## 8. Safeguards
The website is designed to use HTTPS, password hashing, token hashing, server-side access controls and security records. No online service is risk-free. We will notify the relevant supervisory authority and affected individuals of personal data breaches when required by law.

## 9. Children
Accounts and bookings are intended for adult parents or carers. If a service needs information about a child, the child's rights and interests must be respected. [PENDING: CONFIRM THE LAWFUL BASIS, AUTHORITY OF PARENT OR CARER, TRANSPARENCY AND HANDLING PROCEDURES FOR ANY CHILD DATA.]

## 10. Cookies and updates
See the [Cookie Policy](/cookies). We will update our privacy information when our practices change and show the revision date here.
`;
