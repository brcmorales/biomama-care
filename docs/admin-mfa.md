# MFA administrativo — procedimento de implantação e recuperação

**Não use estas etapas diretamente no banco de produção sem revisão, autorização, backup restaurável e teste de homologação.** A entrega é uma proposta de código, não confirmação de que a administração já está protegida no site publicado.

## Como a proteção funciona

- Administradores em produção precisam de uma conta existente de perfil ADMIN, senha e código TOTP. Contas CLIENT não precisam de TOTP. O API móvel não concede sessões administrativas.
- Se um administrador já está inscrito no MFA, ele precisa do segundo fator também fora de produção.
- A aplicação recusa sessões administrativas antigas ou sem confirmação MFA em produção, e limita a validade de sessões administrativas a 8h. Rotação de segredo revoga todas as sessões e os links de recuperação existentes.
- Segredos de 160 bits são criptografados com AES-256-GCM, IV aleatório e identificação do usuário autenticada como AAD. A chave fica fora do banco e do Git. O código TOTP é SHA-1 de seis dígitos, 30s, com tolerância de ±1 janela; cada contador só é aceito uma vez, sob bloqueio de linha no mesmo commit que emite a sessão. Cinco tentativas erradas desencadeiam o bloqueio da conta.
- Não há exportação da chave pelo aplicativo, QR externo, códigos de recuperação reutilizáveis ou botão web para desabilitar MFA. O procedimento de recuperação é específico do operador autorizado. A senha redefinida por e-mail não remove MFA nem concede sessão.

## Antes de ativar

1. Confirme que existe uma conta ADMIN separada, controlada pela proprietária (não reutilize nem promova uma conta CLIENT). Preserve acesso de operador à infraestrutura e ao banco para recuperação. Se possível, prepare uma segunda conta ADMIN de contingência, igualmente protegida, distinta e controlada por outro operador autorizado.
2. Em homologação obtenha backup, aplique as migrações aditivas e teste a restauração. As colunas MFA podem ser instaladas primeiro; a aplicação antiga ignora essas colunas. Não deixe a versão antiga acessível depois de ativar MFA, pois ela não verifica o fator.
3. Gere uma chave independente de 32 bytes criptograficamente aleatórios, representada por 64 caracteres hexadecimais. Armazene **ADMIN_MFA_KEY** no cofre de segredos da infraestrutura e como variável exclusiva de servidor (nunca NEXT_PUBLIC_, Git, chat, histórico de terminal ou arquivos compartilhados). Use chaves distintas em cada ambiente. O operador deve ter acesso temporário e controlado à mesma chave usada pelo servidor.
4. Reúna a proprietária e o operador autorizado num terminal privado, local e interativo, sem gravação, compartilhamento de tela, CI ou redirecionamento. Configure somente o DATABASE_URL de homologação e ADMIN_MFA_KEY correspondente; a aplicação espera as variáveis em .env para execução do script npm. O arquivo .env é local, restrito ao operador, ignorado pelo Git; prefira injetar as variáveis de ambiente via cofre quando possível.
5. Com a migração aplicada e Prisma Client regenerado, execute no diretório web:

   ```sh
   npm run admin:mfa -- enroll
   ```

   O script exige a senha atual, confirmação explícita e um código válido do novo autenticador. A chave de configuração em base32 é exibida uma única vez no terminal; a proprietária deve adicioná-la manualmente a um autenticador confiável (entrada baseada em tempo, SHA-1, seis dígitos, 30s). Não fotografe, copie para mensagens ou guarde em documentação. O terminal não deve ser gravado; limpe o histórico de tela após o uso. O script não salva a chave em texto puro. A configuração anterior continua intacta se não houver confirmação/commit.
6. Aguarde a próxima janela de 30 segundos e teste login com senha + código. Teste rejeição de senha ou código incorretos, repetição do código, sessão antiga, API móvel, redefinição da senha e login da cliente. Confirme que o bloqueio e rate limit funcionam com múltiplas instâncias. Só então valide o deploy de produção.
7. Programe a implantação em janela de manutenção, com migração prévia, pelo menos um administrador inscrito e chave confirmada na infraestrutura. Enquanto ainda estiver na versão antiga, MFA não é efetivo. A partir da versão que exige MFA, os administradores não inscritos ou sem a chave válida não conseguem entrar; **clientes, recuperação de senha e páginas públicas continuam independentes**. Não marque a operação pronta antes do teste.

## Recuperação de dispositivo

Somente operador autorizado, após verificação de identidade e aprovação da proprietária, em terminal privado e no ambiente correto:

```sh
npm run admin:mfa -- rotate
```

A senha atual é solicitada; caso tenha sido perdida, use recuperação pelo e-mail antes da rotação. O script gera um segredo novo, exige código do novo autenticador, substitui o segredo atomicamente e revoga sessões e links pendentes. O antigo autenticador deixa de funcionar. Não há mecanismo de desligar MFA para recuperar acesso.

Se a chave de criptografia se perder, novos logins administrativos não são possíveis. O operador deve aprovar a emissão/instalação de uma chave nova e rotacionar cada conta administradora novamente (não é necessário descriptografar o segredo anterior). Revogue todas as sessões administrativas da chave anterior na janela de manutenção e teste o restabelecimento antes de reabrir admin. Não reative uma aplicação sem MFA como recuperação. O acesso do operador ao banco deve ser protegido com MFA do provedor e privilégios mínimos, separado dos acessos das clientes.

Registro de auditoria: a rotação/inscrição gera evento sem segredo nem código. Como a CLI não é uma sessão web, o ator de banco é nulo; registre identidade do operador, motivo, aprovação e horário no sistema operacional de controle de mudanças, sem dados de autenticação.

## Limitações

TOTP é resistente à reutilização do código, mas não é resistente a phishing em tempo real; planeje WebAuthn/passkeys para proteção mais forte. MFA não substitui proteção WAF, monitoramento, gestão de dispositivos, revogação de sessões, controle de acesso ao banco ou avaliação de fornecedores. Não foi executada uma migração no ambiente real durante esta implementação.
