# Campos Market List

Lista de compras responsiva com cadastro de conta, produtos, quantidades, preços, marcação de itens pegos e totais em tempo real. Os dados ficam no Supabase, separados por usuário.

As quantidades podem ser cadastradas em unidades inteiras (`un`) ou em quilogramas (`kg`), aceitando até três casas decimais. O preço é informado por unidade ou por kg, conforme a opção escolhida, e o subtotal do item é calculado como preço × quantidade. O botão de edição abre um formulário integrado para alterar nome, quantidade, unidade e preço.

## Requisitos

- Python 3.10 ou superior (o servidor usa apenas a biblioteca padrão)
- Projeto Supabase

## Configurar o Supabase

1. Crie um projeto no [Supabase](https://supabase.com/).
2. No painel, abra **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e execute. Se já tinha instalado a versão anterior, pode executar o script atualizado novamente: ele converte quantidades existentes para `un`, adiciona suporte a kg e mantém os produtos cadastrados.
3. Em **Authentication → Sign In / Providers → Email**, mantenha o provedor de e-mail ativo e habilite o cadastro de novos usuários. Se a confirmação de e-mail estiver ativa, cada cliente precisará confirmar o endereço antes do primeiro login.
4. Em **Authentication → URL Configuration**, configure a URL do seu site no Cloudflare Pages como **Site URL** e adicione-a às URLs de redirecionamento permitidas.
5. Em **Project Settings → API**, copie a Project URL e a chave `anon`/publishable. Nunca coloque a chave `service_role` no navegador.
6. Para desenvolvimento local, configure as variáveis de ambiente no terminal:

   ```powershell
   $env:SUPABASE_URL = "https://seu-projeto.supabase.co"
   $env:SUPABASE_ANON_KEY = "sua-chave-publica"
   python main.py
   ```

7. Abra [http://localhost:8000](http://localhost:8000), escolha **Cadastre-se** e crie uma conta.

## Publicar no Cloudflare Pages

O Cloudflare Pages publica os arquivos estáticos em `public/`; a aplicação Python é usada para executar o projeto localmente.

1. Copie os valores públicos do Supabase nos campos `supabaseUrl` e `supabaseAnonKey` de `public/config.js`.
2. Envie a pasta do projeto a um repositório Git ou faça upload dos arquivos no Cloudflare Pages.
3. Crie um projeto Pages conectado ao repositório e use:
   - **Build command:** vazio
   - **Build output directory:** `public`
4. Faça o deploy e abra o endereço Pages criado. A tabela e as políticas RLS precisam estar configuradas no Supabase.

A URL e a chave `anon`/publishable são configurações públicas do cliente. A proteção dos dados é feita pela autenticação e pelas políticas RLS: cada registro pertence ao usuário em `owner_id`, e usuários sem sessão não têm acesso à tabela. Não use a chave `service_role` em `config.js`.

## Usar o servidor local

```powershell
python main.py
```

Para mudar a porta, defina `PORT` antes de iniciar. A logo fornecida é usada na tela de entrada, na marca do aplicativo e como favicon.
