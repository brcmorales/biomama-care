// E-mails: a plain-text version plus a branded HTML version (tables + inline styles, because e-mail
// apps ignore normal CSS). Every piece of user text is escaped. Language follows the user's choice.
export type Msg = { subject: string; text: string; html: string };
type Lang = 'en' | 'pt';
const lang = (l: string): Lang => (l === 'pt' ? 'pt' : 'en');

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const C = { teal: '#0A6B63', tealDark: '#07524C', pink: '#FBC5CF', pinkSoft: '#FDE8EC', cream: '#FAF6EE', ink: '#1F3330', muted: '#5B6F6B', line: '#E6DFD2' };
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', Helvetica, Arial, sans-serif";

function layout(opts: { language: Lang; preheader: string; title: string; bodyHtml: string; siteUrl: string; footer: string }): string {
  const logo = opts.siteUrl ? `<img src="${esc(opts.siteUrl)}/brand/logo-mark.png" width="56" alt="" style="display:inline-block;vertical-align:middle;border:0;margin-right:10px;" />` : '';
  return `<!doctype html>
<html lang="${opts.language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(opts.title)}</title></head>
<body style="margin:0;padding:0;background:${C.cream};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.cream};">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream};"><tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${C.line};border-radius:20px;overflow:hidden;">
    <tr><td align="center" style="background:${C.pinkSoft};padding:28px 24px 18px;border-bottom:3px solid ${C.pink};">
      ${logo}<span style="font-family:${SERIF};font-size:26px;font-weight:bold;color:${C.teal};vertical-align:middle;">Biomama Care</span>
      <div style="font-family:${SANS};font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${C.muted};margin-top:8px;">Breastfeeding Counsellor &middot; Dublin</div>
      <div style="font-size:18px;color:${C.pink};letter-spacing:8px;margin-top:10px;">&#10047; &#10047; &#10047;</div>
    </td></tr>
    <tr><td style="padding:32px 32px 8px;font-family:${SANS};font-size:16px;line-height:1.7;color:${C.ink};">${opts.bodyHtml}</td></tr>
    <tr><td align="center" style="padding:8px 32px 28px;">
      <div style="font-size:16px;color:${C.pink};letter-spacing:8px;">&#10047; &#10047; &#10047;</div>
    </td></tr>
    <tr><td style="background:${C.teal};padding:22px 32px;font-family:${SANS};font-size:13px;line-height:1.6;color:#EAF5F2;text-align:center;">${opts.footer}</td></tr>
  </table>
</td></tr></table></body></html>`;
}

const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px auto;"><tr><td align="center" bgcolor="${C.teal}" style="border-radius:999px;">
  <a href="${esc(href)}" style="display:inline-block;padding:14px 32px;font-family:${SANS};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px;">${esc(label)}</a></td></tr></table>`;

const h1 = (t: string) => `<h1 style="font-family:${SERIF};font-size:30px;line-height:1.25;color:${C.teal};margin:0 0 14px;font-weight:normal;">${t}</h1>`;
const p = (t: string) => `<p style="margin:0 0 16px;">${t}</p>`;
const small = (t: string) => `<p style="margin:0 0 16px;font-size:13px;color:${C.muted};text-align:center;">${t}</p>`;

const COPY = {
  en: {
    welcomeSubject: (n: string) => `Welcome to Biomama Care, ${n}`,
    confirmSubject: 'Confirm your email - Biomama Care',
    preWelcome: 'Your account is ready. One small step left: confirm your email.',
    preConfirm: 'Confirm your email to start booking.',
    hello: (n: string) => `Welcome, ${n}.`,
    glad: 'We are so happy you are here.',
    story: 'Biomama Care was created to walk beside you, from pregnancy through every stage of breastfeeding and the postpartum, with warmth, up-to-date evidence and no judgement. You do not need a perfect motherhood. A possible, conscious and supported one is more than enough, and every woman blooms in her own time.',
    stepTitle: 'One last little step',
    stepText: 'Sign in to the account you created, then reopen this email and confirm your address to book your first session.',
    confirmHeading: 'Confirm your email',
    confirmText: 'Sign in to your account, then use the button below to confirm your email address.',
    button: 'Confirm my email',
    valid: 'This link is valid for 24 hours.',
    nextTitle: 'What you can do here',
    next: ['Explore our services and find the support that fits you', 'Book a one-to-one session in Dublin or online, in English or Portuguese', 'Come back any time: we are here at every stage'],
    signoff: 'With care,',
    signName: 'Dayse Morales',
    signRole: 'Breastfeeding Counsellor, Biomama Care',
    slogan: 'Nurturing those who nurture life.',
    footerWhy: 'You are receiving this email because an account was created with this address. If it was not you, do not confirm the address. Ignore this message, or use password recovery on our website to secure an account you already own.',
    disclaimer: 'Information we share does not replace advice from your GP or midwife.',
    plainLink: 'If the button does not work, copy this link into your browser:',
  },
  pt: {
    welcomeSubject: (n: string) => `Bem-vinda à Biomama Care, ${n}`,
    confirmSubject: 'Confirme seu e-mail - Biomama Care',
    preWelcome: 'Sua conta está pronta. Falta só um passo: confirmar seu e-mail.',
    preConfirm: 'Confirme seu e-mail para começar a agendar.',
    hello: (n: string) => `Bem-vinda, ${n}.`,
    glad: 'Que alegria ter você aqui.',
    story: 'A Biomama Care nasceu para caminhar ao seu lado, da gestação a cada etapa da amamentação e do puerpério, com acolhimento, evidências atualizadas e sem julgamentos. Você não precisa de uma maternidade perfeita. Uma maternidade possível, consciente e amparada já é mais que suficiente, e cada mulher floresce no seu próprio tempo.',
    stepTitle: 'Só mais um passinho',
    stepText: 'Entre na conta que você criou, reabra este e-mail e confirme o endereço para poder agendar sua primeira sessão.',
    confirmHeading: 'Confirme seu e-mail',
    confirmText: 'Entre na sua conta e use o botão abaixo para confirmar seu e-mail.',
    button: 'Confirmar meu e-mail',
    valid: 'Este link vale por 24 horas.',
    nextTitle: 'O que você pode fazer aqui',
    next: ['Conhecer os serviços e encontrar o apoio que combina com você', 'Agendar uma sessão individual em Dublin ou online, em inglês ou português', 'Voltar sempre que precisar: estamos aqui em cada etapa'],
    signoff: 'Com carinho,',
    signName: 'Dayse Morales',
    signRole: 'Consultora de Amamentação, Biomama Care',
    slogan: 'Cuidando de quem nutre a vida.',
    footerWhy: 'Você recebeu este e-mail porque uma conta foi criada com este endereço. Se não foi você, não confirme o endereço. Ignore a mensagem ou use a recuperação de senha no site para proteger uma conta que já é sua.',
    disclaimer: 'As informações que compartilhamos não substituem a orientação do seu médico ou enfermeira obstetra.',
    plainLink: 'Se o botão não funcionar, copie este link no navegador:',
  },
} as const;

const firstName = (full: string) => full.trim().split(/\s+/)[0] || '';

// Welcome + confirmation in ONE e-mail (welcome = true, sent at sign-up), or a short confirmation only (resend).
export function verifyEmailMessage(language: string, link: string, opts: { fullName: string; welcome: boolean; siteUrl: string }): Msg {
  const l = lang(language);
  const c = COPY[l];
  const name = firstName(opts.fullName);
  const nameHtml = esc(name);

  const bodyHtml = opts.welcome
    ? h1(c.hello(nameHtml)) + p(`<strong>${c.glad}</strong>`) + p(c.story) +
      `<div style="background:${C.pinkSoft};border-radius:16px;padding:20px 22px;margin:22px 0;text-align:center;">
        <div style="font-family:${SERIF};font-size:20px;color:${C.teal};margin-bottom:6px;">${c.stepTitle}</div>
        <div>${c.stepText}</div>${button(link, c.button)}
        <div style="font-size:13px;color:${C.muted};">${c.valid}</div></div>` +
      `<p style="margin:0 0 8px;font-family:${SERIF};font-size:20px;color:${C.teal};">${c.nextTitle}</p>
       <ul style="margin:0 0 20px;padding-left:20px;">${c.next.map((x) => `<li style="margin-bottom:6px;">${x}</li>`).join('')}</ul>` +
      p(`${c.signoff}<br><strong style="font-family:${SERIF};font-size:18px;color:${C.teal};">${c.signName}</strong><br><span style="color:${C.muted};font-size:14px;">${c.signRole}</span>`)
    : h1(c.confirmHeading) + p(c.confirmText) + button(link, c.button) + small(c.valid);

  const footer = `<div style="font-family:${SERIF};font-size:16px;font-style:italic;color:#ffffff;margin-bottom:10px;">${c.slogan}</div>
    <div style="margin-bottom:8px;">Dublin, Ireland</div><div style="opacity:.85;">${c.footerWhy}<br>${c.disclaimer}</div>`;

  const subject = opts.welcome ? c.welcomeSubject(name || (l === 'pt' ? 'mamãe' : 'mum')) : c.confirmSubject;
  const text = opts.welcome
    ? `${c.hello(name)}\n\n${c.glad}\n\n${c.story}\n\n${c.stepTitle}\n${c.stepText}\n\n${link}\n\n${c.valid}\n\n${c.nextTitle}\n- ${c.next.join('\n- ')}\n\n${c.signoff}\n${c.signName}\n${c.signRole}\n\n${c.slogan}\nDublin, Ireland\n${c.footerWhy}`
    : `${c.confirmHeading}\n\n${c.confirmText}\n\n${link}\n\n${c.valid}\n\n${c.slogan}`;

  return {
    subject,
    text,
    html: layout({ language: l, preheader: opts.welcome ? c.preWelcome : c.preConfirm, title: subject, bodyHtml, siteUrl: opts.siteUrl, footer }),
  };
}

export function resetPasswordMessage(language: string, link: string, opts: { siteUrl: string }): Msg {
  const l = lang(language);
  const t =
    l === 'pt'
      ? { subject: 'Redefinir sua senha - Biomama Care', pre: 'Escolha uma nova senha. O link vale por 1 hora.', h: 'Redefinir sua senha', body: 'Recebemos um pedido para redefinir sua senha. Aperte o botão para escolher uma nova.', btn: 'Escolher nova senha', valid: 'Este link vale por 1 hora.', ignore: 'Se não foi você, ignore esta mensagem: sua senha continua a mesma.' }
      : { subject: 'Reset your password - Biomama Care', pre: 'Choose a new password. The link is valid for 1 hour.', h: 'Reset your password', body: 'We received a request to reset your password. Press the button to choose a new one.', btn: 'Choose a new password', valid: 'This link is valid for 1 hour.', ignore: 'If this was not you, ignore this message: your password stays the same.' };
  const c = COPY[l];
  const bodyHtml = h1(t.h) + p(t.body) + button(link, t.btn) + small(t.valid) + small(t.ignore);
  const footer = `<div style="font-family:${SERIF};font-size:16px;font-style:italic;color:#ffffff;margin-bottom:10px;">${c.slogan}</div><div>Dublin, Ireland</div>`;
  return {
    subject: t.subject,
    text: `${t.h}\n\n${t.body}\n\n${link}\n\n${t.valid}\n${t.ignore}\n\n${c.slogan}`,
    html: layout({ language: l, preheader: t.pre, title: t.subject, bodyHtml, siteUrl: opts.siteUrl, footer }),
  };
}
