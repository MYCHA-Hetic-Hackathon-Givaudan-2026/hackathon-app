import type { ReactNode } from 'react';
import {
  asRecord,
  fmtInt,
  num,
  pct,
  regionsOf,
  str,
  type ForecastroResultat,
  type ResultatSource,
  type TopVideo,
} from '../lib/resultat';
import { formatYm, type Signal } from '../lib/signaux';
import { gaugePercent, nettete, predictionPhrase } from '../lib/verdict';

type ProductSheetProps = {
  titre: string;
  signal?: Signal | null;
  resultat: ForecastroResultat | null;
  source: ResultatSource | null;
  loading?: boolean;
  onClose: () => void;
  onBrief: () => void;
};

function Accordion({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details className="product-sheet__acc" open={defaultOpen || undefined}>
      <summary className="product-sheet__acc-sum">
        <span className="product-sheet__acc-mark" aria-hidden="true" />
        {title}
      </summary>
      <div className="product-sheet__acc-body">{children}</div>
    </details>
  );
}

function KpiCard({
  label,
  value,
  delta,
  note,
  info,
}: {
  label: string;
  value: string;
  delta?: string | null;
  note?: string | null;
  info?: string | null;
}) {
  return (
    <div className="kpi-card">
      <div className="kpi-card__top">
        <span className="kpi-card__label">
          {label}
          {info ? (
            <button
              type="button"
              className="kpi-card__info"
              aria-label={`Précision : ${info}`}
              title={info}
            >
              i
            </button>
          ) : null}
        </span>
        {delta ? <span className="kpi-card__delta">{delta}</span> : null}
      </div>
      <p className="kpi-card__value">{value}</p>
      {note ? <p className="kpi-card__note">{note}</p> : null}
      {info ? (
        <p className="kpi-card__info-text">
          <span className="visually-hidden">Précision : </span>
          {info}
        </p>
      ) : null}
    </div>
  );
}

function deltaPts(v: number | null, unit = 'pts'): string | null {
  if (v == null) return null;
  const sign = v > 0 ? '▲ +' : v < 0 ? '▼ ' : '';
  return `${sign}${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ${unit}`;
}

function deltaPct(v: number | null): string | null {
  if (v == null) return null;
  const p = 100 * v;
  const sign = p > 0 ? '▲ +' : p < 0 ? '▼ ' : '';
  return `${sign}${p.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} %`;
}

export function ProductSheet({
  titre,
  signal,
  resultat,
  source,
  loading = false,
  onClose,
  onBrief,
}: ProductSheetProps) {
  const pred = resultat?.prediction;
  const label =
    pred?.label === 'buzz' || pred?.label === 'tendance'
      ? pred.label
      : signal?.profil === 'buzz'
        ? 'buzz'
        : signal?.profil === 'durable'
          ? 'tendance'
          : null;
  const score = pred?.score ?? null;
  const net = nettete(score);
  const phrase = predictionPhrase(label, score);
  const regions = regionsOf(resultat);
  const kpis = asRecord(resultat?.veille?.kpis);
  const gt = asRecord(kpis?.google_trends);
  const tiktok = asRecord(kpis?.tiktok);
  const ig = asRecord(kpis?.instagram);
  const yt = asRecord(kpis?.youtube);
  const ytc = asRecord(kpis?.youtube_commentaires);
  const x = asRecord(kpis?.x);
  const topVideos = (resultat?.veille?.top_videos ?? []) as TopVideo[];
  const manquants = resultat?.manquants ?? [];
  const regionTop = asRecord(gt?.region_top);
  const geoLabel = str(regionTop?.region) ?? (signal ? `${signal.pays}` : null);

  const gauge =
    score != null ? Math.max(0, Math.min(100, gaugePercent(score))) : 50;

  return (
    <aside className="product-sheet tr-rise" aria-label={`Fiche ${titre}`}>
      <header className="product-sheet__head">
        <div className="product-sheet__head-row">
          {geoLabel ? (
            <p className="product-sheet__geo">{geoLabel}</p>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="product-sheet__close"
            aria-label="Fermer la fiche"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <h2 className="product-sheet__title">{titre}</h2>
        <p className="product-sheet__sub">
          {resultat?.categorie ?? signal?.famille ?? '—'}
          {signal?.domaine ? ` · ${signal.domaine}` : ''}
        </p>
        <div className="product-sheet__badges">
          {label ? (
            <span className={`heat-verdict heat-verdict--${label}`}>
              {label}
            </span>
          ) : null}
          {net ? (
            <span className="product-sheet__badge">Verdict {net}</span>
          ) : null}
          {source ? (
            <span
              className={
                source === 'cache'
                  ? 'heat-badge heat-badge--cache'
                  : 'heat-badge'
              }
            >
              {source === 'cache' ? 'Données réelles' : 'direct'}
            </span>
          ) : null}
        </div>
      </header>

      <div className="product-sheet__scroll">
        {loading ? (
          <div className="product-sheet__loading" aria-busy="true">
            <div className="tr-sk" />
            <div className="tr-sk" />
            <p>Chargement du résultat Forecastro…</p>
          </div>
        ) : null}

        {phrase ? <p className="product-sheet__phrase">{phrase}</p> : null}

        {score != null ? (
          <div
            className="product-sheet__gauge"
            role="img"
            aria-label={`Force du verdict : ${score.toLocaleString('fr-FR', { maximumFractionDigits: 3 })} — Buzz à gauche, Tendance à droite`}
          >
            <div className="product-sheet__gauge-labels">
              <span>Buzz</span>
              <span>Tendance</span>
            </div>
            <div className="product-sheet__gauge-track">
              <span
                className="product-sheet__gauge-thumb"
                style={{ left: `${gauge}%` }}
              />
            </div>
            <p className="product-sheet__gauge-cap">
              Force du verdict (score{' '}
              {score.toLocaleString('fr-FR', { maximumFractionDigits: 3 })}, ce
              n’est pas un pourcentage)
            </p>
          </div>
        ) : signal ? (
          <div
            className={
              label === 'buzz'
                ? 'product-sheet__seed-score product-sheet__seed-score--buzz'
                : 'product-sheet__seed-score product-sheet__seed-score--tendance'
            }
          >
            <strong>{signal.confiance_pct} %</strong>
            <span>{label === 'buzz' ? 'Buzz' : 'Tendance'}</span>
            <p className="product-sheet__gauge-cap">
              Confiance seed (globe) — pas un score Forecastro
            </p>
          </div>
        ) : null}

        <div className="product-sheet__dates">
          <div>
            <span className="tr-kicker">Décollage</span>
            <strong>
              {pred?.t0
                ? pred.t0
                : signal?.decollage
                  ? formatYm(signal.decollage)
                  : '—'}
            </strong>
          </div>
          <div>
            <span className="tr-kicker">
              {resultat ? 'Jugé le' : 'Prédit en'}
            </span>
            <strong>
              {resultat?.detecte_le ??
                (signal?.predit_en ? formatYm(signal.predit_en) : '—')}
            </strong>
          </div>
          <div>
            <span className="tr-kicker">
              {resultat ? 'Dernière veille' : 'Vérifiable en'}
            </span>
            <strong>
              {resultat?.veille?.dernier_releve ??
                (signal?.verifiable_en ? formatYm(signal.verifiable_en) : '—')}
            </strong>
          </div>
        </div>

        {!resultat && !loading ? (
          <p className="product-sheet__note" role="status">
            Produit seed (globe) : pas de Resultat Forecastro ni de chaleur
            pays. Contenu ci-dessous issu du seed.
          </p>
        ) : null}

        {regions.length > 0 ? (
          <Accordion title="Où l’on cherche" defaultOpen>
            <p className="product-sheet__legend">
              100 = le pays où le sujet pèse le plus ; ce n’est pas un nombre de
              recherches ni une confiance.
            </p>
            <ul className="product-sheet__ranks">
              {regions.slice(0, 8).map((r) => (
                <li key={r.iso}>
                  <span>{r.region}</span>
                  <span className="product-sheet__bar-wrap" aria-hidden="true">
                    <span
                      className="product-sheet__bar"
                      style={{ width: `${r.interet}%` }}
                    />
                  </span>
                  <strong>{r.interet}</strong>
                </li>
              ))}
            </ul>
            <p className="kpi-card__note">
              {regions.length} pays avec assez de recherches
              {resultat?.veille?.dernier_releve
                ? ` · relevé du ${resultat.veille.dernier_releve}`
                : ''}
            </p>
          </Accordion>
        ) : null}

        {kpis ? (
          <Accordion title="Les chiffres de la dernière veille">
            {gt ? (
              <>
                <p className="product-sheet__plat">Google</p>
                <KpiCard
                  label="Intérêt Google sur 3 jours"
                  value={
                    num(gt.interet_moyen_3j) != null
                      ? `${fmtInt(num(gt.interet_moyen_3j))} / 100`
                      : '—'
                  }
                  delta={deltaPct(num(gt.variation_3j))}
                  note={str(gt.comparaison)}
                  info={str(gt.attention)}
                />
              </>
            ) : null}
            {tiktok ? (
              <>
                <p className="product-sheet__plat">TikTok</p>
                <KpiCard
                  label="Vues des vidéos publiées depuis 7 jours"
                  value={fmtInt(num(tiktok.vues_nouvelles_videos_7j))}
                  note={str(tiktok.comparaison)}
                  info={str(tiktok.attention)}
                />
                <KpiCard
                  label="Part des vues de la vidéo la plus vue"
                  value={pct(
                    num(asRecord(tiktok.concentration)?.part_vues_top_video),
                  )}
                  info={str(tiktok.attention)}
                />
                <KpiCard
                  label="Enregistrements par vue"
                  value={pct(
                    num(asRecord(tiktok.enregistrements)?.taux_enregistrement),
                  )}
                />
              </>
            ) : null}
            {ig ? (
              <>
                <p className="product-sheet__plat">Instagram</p>
                <KpiCard
                  label="Reels populaires publiés depuis 90 jours"
                  value={fmtInt(num(ig.reels_populaires_90j))}
                  delta={deltaPct(num(ig.variation))}
                  note={str(ig.comparaison)}
                  info={str(ig.attention)}
                />
                <KpiCard
                  label="Part des Reels mis en avant de moins de 90 jours"
                  value={pct(num(ig.part_reels_recents_90j))}
                  note={str(ig.comparaison)}
                />
              </>
            ) : null}
            {yt ? (
              <>
                <p className="product-sheet__plat">YouTube</p>
                <KpiCard
                  label="Engagement : j’aime et commentaires par vue"
                  value={pct(num(yt.taux_engagement_6m))}
                  delta={deltaPts(num(yt.variation_pts))}
                  note={str(yt.comparaison)}
                  info={str(yt.attention)}
                />
              </>
            ) : null}
            {ytc ? (
              <>
                <p className="product-sheet__plat">Commentaires YouTube</p>
                <KpiCard
                  label="Part de commentaires positifs"
                  value={pct(num(ytc.part_positifs_6m))}
                  delta={deltaPts(num(ytc.variation_pts_positifs))}
                  note={str(ytc.comparaison)}
                  info={str(ytc.attention)}
                />
              </>
            ) : null}
            {x ? (
              <>
                <p className="product-sheet__plat">X (Twitter)</p>
                <KpiCard
                  label="Part de tweets donnant un avis personnel"
                  value={pct(num(x.part_avis))}
                  delta={deltaPts(num(x.variation_pts))}
                  note={str(x.comparaison)}
                  info={str(x.attention)}
                />
              </>
            ) : null}
          </Accordion>
        ) : null}

        {ytc ? (
          <Accordion title="Ce que disent les gens">
            <p className="product-sheet__phrase">
              Sur {fmtInt(num(ytc.n))} commentaires YouTube des 6 derniers mois
              :
            </p>
            <ul className="product-sheet__avis">
              <li>
                <strong>{pct(num(ytc.part_positifs_6m), 0)}</strong> positifs
              </li>
              <li>
                <strong>{pct(num(ytc.part_negatifs_6m), 0)}</strong> négatifs
              </li>
              <li>
                <strong>{pct(num(ytc.part_intention_6m), 0)}</strong> veulent
                essayer / acheter / refaire
              </li>
            </ul>
            <p className="kpi-card__note">
              Agrégats du Resultat — pas de citations textuelles dans le
              contrat.
            </p>
          </Accordion>
        ) : null}

        {topVideos.length > 0 ? (
          <Accordion title="Vidéos les plus vues">
            <ol className="product-sheet__videos">
              {topVideos.slice(0, 8).map((v, i) => (
                <li key={v.url}>
                  <span className="product-sheet__vid-rank">{i + 1}</span>
                  <div>
                    <a href={v.url} target="_blank" rel="noopener noreferrer">
                      {v.plateforme}
                      {v.publiee_le ? ` · ${v.publiee_le}` : ''}
                    </a>
                    {v.vues_par_jour != null ? (
                      <span className="kpi-card__note">
                        {fmtInt(v.vues_par_jour)} vues/jour
                      </span>
                    ) : null}
                  </div>
                  <strong>{fmtInt(v.vues)}</strong>
                </li>
              ))}
            </ol>
          </Accordion>
        ) : null}

        {manquants.length > 0 ? (
          <Accordion title="Ce qu’on n’a pas pu mesurer">
            <ul className="product-sheet__manquants">
              {manquants.map((m) => (
                <li key={m.champ}>
                  <code>{m.champ}</code> — {m.raison}
                </li>
              ))}
            </ul>
          </Accordion>
        ) : null}

        {kpis ? (
          <Accordion title="Sources">
            <ul className="product-sheet__sources">
              {tiktok && num(tiktok.n) != null ? (
                <li>TikTok : {fmtInt(num(tiktok.n))} contenus</li>
              ) : null}
              {ig && num(ig.n) != null ? (
                <li>Instagram : {fmtInt(num(ig.n))} contenus</li>
              ) : null}
              {yt && num(yt.n) != null ? (
                <li>YouTube : {fmtInt(num(yt.n))} vidéos</li>
              ) : null}
              {ytc && num(ytc.n) != null ? (
                <li>Commentaires YouTube : {fmtInt(num(ytc.n))}</li>
              ) : null}
              {x && num(x.n) != null ? (
                <li>X : {fmtInt(num(x.n))} tweets</li>
              ) : null}
            </ul>
            <p>
              <a
                href={`https://trends.google.com/trends/explore?q=${encodeURIComponent(titre)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Ouvrir Google Trends pour « {titre} »
              </a>
            </p>
          </Accordion>
        ) : null}

        {signal ? (
          <>
            <Accordion title="Ce qui plaît" defaultOpen={!resultat}>
              <p className="product-sheet__phrase">{signal.ce_qui_plait}</p>
            </Accordion>
            <Accordion title="Ce qui se dit" defaultOpen={!resultat}>
              <p className="product-sheet__phrase">{signal.veille_resume}</p>
            </Accordion>
            {signal.matieres.length > 0 ? (
              <Accordion title="Matières & notes" defaultOpen={!resultat}>
                <ul className="product-sheet__matieres">
                  {signal.matieres.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </Accordion>
            ) : null}
            <Accordion title="Repères seed">
              <ul className="product-sheet__sources">
                <li>
                  Pays : {signal.pays} ({signal.cc})
                </li>
                <li>
                  Domaine : {signal.domaine} · {signal.famille}
                </li>
                <li>Confiance : {signal.confiance_pct} %</li>
                {signal.croissance_pct != null ? (
                  <li>
                    Croissance :{' '}
                    {signal.croissance_pct.toLocaleString('fr-FR', {
                      maximumFractionDigits: 1,
                    })}{' '}
                    %
                  </li>
                ) : null}
                {signal.statut_data ? (
                  <li>Statut data : {signal.statut_data}</li>
                ) : null}
              </ul>
            </Accordion>
          </>
        ) : null}
      </div>

      <footer className="product-sheet__foot">
        <button
          type="button"
          className="product-sheet__brief"
          onClick={onBrief}
        >
          Envoyer le brief
        </button>
      </footer>
    </aside>
  );
}
