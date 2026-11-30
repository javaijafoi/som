# Pico Som — diagnóstico de fone Bluetooth, microfone e câmera

App web de um arquivo só (`index.html`), irmão do [Rede](https://rede.javaijafoi.dev), feito para conferir áudio, Bluetooth, microfone e câmera antes de calls ou mesas de RPG. Sem cadastro e sem enviar nada para servidor.

## O que faz
- **Fone & Bluetooth**: teste L/R, graves/médios/agudos, varredura 60 Hz–14 kHz, detector de queda de perfil Bluetooth (A2DP → Hands-Free HFP) quando o microfone liga junto, e medidor de atraso/latência em ms (por ajuste visual ou toque no ritmo).
- **Microfone & 5s**: osciloscópio ao vivo, nível RMS/pico em dBFS, alerta de clipping, medição de ruído ambiente (3 s), gravação local de 5 segundos com forma de onda para se ouvir na hora e retorno ao vivo opcional.
- **Câmera**: só liga quando você clica; mostra resolução/FPS reais, espelho, grade 3×3 e aviso de ambiente escuro ou contraluz.
- **Veredito & Histórico**: traduz os resultados para Call, Mesa de RPG, Vídeo/Música e Jogos, salva histórico no `localStorage` e copia o resumo pronto.

## Rodar / testar

Abra `index.html` em um servidor local (ou direto em `localhost` para liberar `getUserMedia` com facilidade):

```bash
python -m http.server 8000
```

Testes unitários da lógica pura:

```bash
node test-som.js
```

## Mais do Peter

Veja o portfólio em https://javaijafoi.dev.
