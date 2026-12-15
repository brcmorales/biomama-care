// Plain-text messages (no HTML: nothing to escape or inject). Language follows the user's choice.
type Msg = { subject: string; text: string };
const lang = (l: string) => (l === 'pt' ? 'pt' : 'en');

export function verifyEmailMessage(language: string, link: string): Msg {
  return lang(language) === 'pt'
    ? {
        subject: 'Confirme seu e-mail - Biomama Care',
        text: `Olá!\n\nPara confirmar seu e-mail e poder agendar, abra o link abaixo (vale por 24 horas):\n\n${link}\n\nSe você não criou uma conta na Biomama Care, ignore esta mensagem.\n\nBiomama Care`,
      }
    : {
        subject: 'Confirm your email - Biomama Care',
        text: `Hello!\n\nTo confirm your email address and be able to book, open the link below (valid for 24 hours):\n\n${link}\n\nIf you did not create a Biomama Care account, you can ignore this message.\n\nBiomama Care`,
      };
}

export function resetPasswordMessage(language: string, link: string): Msg {
  return lang(language) === 'pt'
    ? {
        subject: 'Redefinir sua senha - Biomama Care',
        text: `Olá!\n\nRecebemos um pedido para redefinir sua senha. Abra o link abaixo (vale por 1 hora):\n\n${link}\n\nSe não foi você, ignore esta mensagem: sua senha continua a mesma.\n\nBiomama Care`,
      }
    : {
        subject: 'Reset your password - Biomama Care',
        text: `Hello!\n\nWe received a request to reset your password. Open the link below (valid for 1 hour):\n\n${link}\n\nIf this was not you, ignore this message: your password stays the same.\n\nBiomama Care`,
      };
}
