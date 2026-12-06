# Agendas

Plataforma multi-tenant para agendamento e gestão de barbearias, construída com Next.js,
Tailwind CSS, Supabase Auth, PostgreSQL e Supabase Storage.

## Configuração local

1. Instale Node.js 20.9 ou superior.
2. Copie `.env.example` para `.env.local`.
3. Configure `NEXT_PUBLIC_SUPABASE_URL` com a URL do projeto (`https://<project-ref>.supabase.co`)
   e `NEXT_PUBLIC_SUPABASE_ANON_KEY` com a chave publicável (anon).
4. No Supabase, abra **SQL Editor**, execute o arquivo
   `supabase/migrations/20261206130000_platform_foundation.sql` e confirme que terminou sem erros.
5. Em **Authentication → URL Configuration**, adicione `http://localhost:3000/auth/callback` como
   URL de redirecionamento. Configure também a URL de produção antes de publicar.
6. Execute `npm install`, `npm run dev` e abra `http://localhost:3000`.

Nunca use uma chave `service_role` ou `secret` nas variáveis `NEXT_PUBLIC_*`, no navegador ou no
repositório. A migration cria o bucket público de imagens da barbearia; arquivos privados e dados
de clientes permanecem protegidos pelas políticas RLS.

## Estrutura inicial do banco

A migration cria perfis, barbearias, associações e convites de equipe, catálogo, profissionais,
clientes, horários com intervalos separados para pausas, folgas, agendamentos, planos, assinaturas,
pagamentos, configurações, notificações e auditoria. Os registros operacionais são vinculados a
`shop_id`; as políticas RLS aplicam esse
isolamento. As reservas públicas são feitas por funções transacionais que verificam horário,
duração, escala profissional, folgas e conflitos simultâneos.

Depois de criar e confirmar a própria conta, o proprietário da plataforma deve promover o seu
perfil uma única vez no SQL Editor, substituindo o UUID pelo `id` da sua conta em
**Authentication → Users**:

```sql
update public.profiles
set platform_role = 'super_admin'
where id = 'SEU-UUID-DE-USUARIO';
```

Não execute esse comando para usuários não confiáveis. A role administrativa não pode ser
alterada por uma sessão normal do aplicativo.

## Rotas implementadas

- `/`: página pública da plataforma.
- `/entrar`: cadastro e autenticação por e-mail/senha.
- `/painel`: estabelecimentos associados à conta e cadastro inicial da barbearia.
- `/painel/<slug>`: perfil, serviços, equipe, horários, permissões e agenda do estabelecimento.
- `/admin`: aprovação de estabelecimentos, planos e indicadores gerais (super admin).
- `/convite`: aceitação de convite de equipe vinculado ao e-mail.
- `/barbearia/<slug>`: página pública com consulta de horários e solicitação de reserva.

Os convites geram um link de uso único para envio manual; SMTP, WhatsApp e gateway de pagamento
ainda não estão conectados. Antes de comercializar, aplique a migration no projeto, valide os
fluxos com contas separadas e complete os testes de RLS e de concorrência em homologação.
