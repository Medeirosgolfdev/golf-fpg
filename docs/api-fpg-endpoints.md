# Documentação completa das APIs FPG e golf-portugal.pt

> **Data da investigação:** 14 de Abril de 2026
> **Resumo executivo no `CLAUDE.md`** (secção "FPG — APIs em tempo real")
> **Este ficheiro:** registo exaustivo de tudo o que descobrimos para
> evitar redescobrir mais tarde.

---

## Partes deste documento
> **Dividido a 02/12/2026** (`9bf1e5d6`): tinha 52 KB e o Claude só lê ~48 KB de cada vez (25 000 tokens) — o resto ficava por ler sem ninguém dar por isso. **Este ficheiro lê-se sempre inteiro**; as partes abrem-se conforme o tema. **Nenhum ficheiro passa de 30 KB:** tema novo entra na parte do tema (ou numa parte nova, com linha aqui); parte perto dos 30 KB → abre-se a seguinte e acrescenta-se aqui.

| Parte | O que tem |
|---|---|
| [1-os-dois-websites-gemeos.md](api-fpg-endpoints/1-os-dois-websites-gemeos.md) | **Índice**; **1. Os dois websites gémeos da FPG**; **2. Autenticação ASP.NET**; **3. PageMethods descobertos**; **4. Diferenças críticas entre os gémeos**; **5. Padrão recomendado para nunca falhar**; **6. O proxy golf-portugal.pt**; … |
| [8-estrategia-final-do-nosso.md](api-fpg-endpoints/8-estrategia-final-do-nosso.md) | **8. Estratégia final do nosso proxy**; **9. Estatísticas do scraping de federados**; **10. Comportamentos observados (erros, status codes)**; **11. Ficheiros relacionados**; **12. Lições aprendidas**; **13. O backoffice clubarea (1Page.aspx + HMAC)** |
| [14-estatisticas-de-clubes-stat.md](api-fpg-endpoints/14-estatisticas-de-clubes-stat.md) | **14. Estatísticas de Clubes (stat_*.asp) — público, sem cook…**; **15. Lista de Sócios por clube (members.asp) — público, sem…** |
