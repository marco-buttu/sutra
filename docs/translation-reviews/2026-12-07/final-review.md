# Verifica finale indipendente

**Esito approvato.** Tedesco, cinese semplificato e persiano coprono 106 sutra e 609 glosse ciascuno. Le tre revisioni lessicali sono chiuse, per un totale di 1.827 glosse. Ho ricontrollato direttamente i termini sanscriti ordinati, gli ID, le guide di pronuncia, gli approfondimenti italiani ereditati, gli hash delle fonti e i segnaposto.

Il catalogo e le directory di contenuto hanno esattamente sette lingue: it, en, fr, es, de, zh-CN, fa. L'editor restituisce 51 e 55 sutra per ciascuna. Nei tre nuovi glossari ho confrontato anche ogni coppia ID/glosse servita dall'editor con i file sorgente.

Tutti i 18 hash di contenuto preesistente corrispondono al riferimento iniziale, inclusi i capitoli condivisi, i sutra e il manifest audio. Tra i 20 file campionati le sole differenze sono i due file autorizzati per la resa RTL (JavaScript e CSS). La directory audio corrisponde a HEAD per tutti i 112 file versionati e non presenta aggiunte non tracciate.

Ho rieseguito i 24 casi DOM con i dati finali delle tre lingue nelle versioni separata e incorporata, in modalità pubblica e approfondimenti, e il test delle transizioni RTL. Tutti passati. Questi test usano audio simulato; il collaudo nel browser è gestito separatamente dal responsabile dell'integrazione.
