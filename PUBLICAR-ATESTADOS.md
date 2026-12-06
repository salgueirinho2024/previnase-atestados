# Previna-se Atestados

O index.html abre login.html, e o sistema mantém os módulos de painel, cadastro,
colaboradores e relatórios.

1. Extraia os arquivos na raiz do projeto do sistema de atestados na Vercel.
   Se você for criar um novo projeto para o mesmo sistema, use o preset Other
   com os arquivos estáticos na raiz.
2. Se quiser usar atestados.previna-se.site, adicione esse domínio no projeto do
   aplicativo e configure somente o registro atestados na zona DNS.
3. Confirme a autorização do novo domínio no Firebase Authentication conforme a
   configuração do projeto. Teste com uma conta de teste e dados fictícios.
4. Confira as regras reais do Realtime Database e do Storage antes de usar dados
   de colaboradores. Este pacote mantém o Firebase do código recebido e não
   inclui as regras implantadas no painel.

A página comercial está no pacote do site institucional. Ela recebe pedidos de
demonstração pelo WhatsApp já configurado. O domínio do aplicativo é uma opção
de publicação e ainda precisa ser vinculado.
