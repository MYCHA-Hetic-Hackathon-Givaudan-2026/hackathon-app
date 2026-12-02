import { useState } from 'react';

const REPO =
  'https://github.com/MYCHA-Hetic-Hackathon-Givaudan-2026/hackathon-app';

export function DemoBanner() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <p className="demo-banner">
        Démo — le globe est un jeu figé. Les réponses marquées « cache » ne
        viennent pas d’un modèle en direct.
        <button type="button" onClick={() => setOpen(true)}>
          À propos
        </button>
      </p>
      {open ? (
        <div
          className="demo-about"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-about-title"
        >
          <div className="demo-about__card">
            <h2 id="demo-about-title">Réel et simulé</h2>
            <p>
              Les 45 signaux du globe et leurs suivis sont le seed SQL du
              monolithe. Ce n’est pas la base Forecastro.
            </p>
            <p>
              Une réponse <strong>cache</strong> est lue dans{' '}
              <code>api/data/ai-cache.json</code>, un jeu généré par le modèle
              puis figé. Une réponse <strong>direct</strong> vient du modèle
              configuré (<code>AI_BASE_URL</code>) ou d’une règle locale
              (suivre, épingler).
            </p>
            <p>
              Sans modèle, ou avec <code>AI_CACHE=force</code>, une question
              absente du jeu affiche un message et des suggestions. Ce n’est pas
              une erreur technique.
            </p>
            <p>
              <a href={REPO}>Dépôt GitHub</a>
            </p>
            <button type="button" onClick={() => setOpen(false)}>
              Fermer
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
