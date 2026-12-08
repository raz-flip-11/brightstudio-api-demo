import { useState } from 'react';
import { PLACEHOLDER_PROCESSING, PLACEHOLDER_PUBLICATION, type Publication } from './publications';

/** A publication cover drawn as a physical object: spine shading on the left edge, soft drop shadow.
 *  Landscape documents (slide decks) are shown whole inside the portrait frame instead of cropped. */
export function Cover({ publication }: { publication: Publication }) {
  const [landscape, setLandscape] = useState(false);
  return (
    <span className={`cover ${landscape ? 'cover--landscape' : ''}`}>
      <img
        onLoad={(event) => setLandscape(event.currentTarget.naturalWidth > event.currentTarget.naturalHeight * 1.05)}
        src={publication.isProcessing ? PLACEHOLDER_PROCESSING : publication.thumbnailUrl || PLACEHOLDER_PUBLICATION}
        alt=""
        loading="lazy"
        onError={(event) => {
          event.currentTarget.src = PLACEHOLDER_PUBLICATION;
        }}
      />
      {publication.isProcessing ? (
        <span className="chip chip--processing">Converting</span>
      ) : publication.isTemporary ? (
        <span className="chip">Yours</span>
      ) : null}
    </span>
  );
}
