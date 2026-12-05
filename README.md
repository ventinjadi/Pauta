# Pauta
Ideias, produção e metas de posts para Instagram (Stories e Feed), LinkedIn e X, em PWA. Login no Supabase; ideias, posts e metas ficam em `pauta_state` e as fotos em `pauta_media` (só miniatura e ID do Drive), ambos com RLS por usuário. Nenhum dado pessoal fica no repositório.

## Fluxo
Ideia → Em produção → Agendado → Publicado. Um post pode sair em várias redes; ao ser marcado como Publicado ele conta para a meta de cada rede na data de publicação. Metas por rede, por semana (segunda a domingo) ou por mês.

## Fotos no Google Drive
As fotos originais vão para a pasta **Pauta** no Drive (escopo `drive.file`). A Edge Function `pauta-drive` valida a sessão Supabase e entrega um token temporário usando a mesma conexão Google do Postal (`postal_drive_credentials`, segredos `POSTAL_GOOGLE_*`). Se o Google pedir nova autorização, reconecte o Drive no Postal → Configurações. Tirar uma foto do app ou excluir um post não apaga o arquivo no Drive.

## Publicação
Settings > Pages > Deploy from a branch > main / (root). Para login Google, autorize https://ventinjadi.github.io/Pauta/ e https://ventinjadi.github.io/Pauta/index.html em Supabase Auth → Redirect URLs.
