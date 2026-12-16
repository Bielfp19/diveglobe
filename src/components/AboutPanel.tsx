import { useStore, useT } from '../store'
import { GiftMaker } from './Gift'
import { Gift as GiftIcon } from 'lucide-react'
import { cloudOn } from '../lib/cloud'
import { Band, Panel } from './Panel'
import { Hand } from './Gear'

type Credit = [name: string, url: string, licence: string]
const DATA: Credit[] = [
  ['OpenStreetMap', 'https://www.openstreetmap.org/copyright', 'ODbL 1.0'],
  ['Thermocline site data', 'https://github.com/616fun/thermocline-site-data', 'ODbL 1.0'],
  ['dive-sites-open', 'https://github.com/AndreiC79/dive-sites-open', 'ODbL 1.0'],
  ['OpenDiving Commons', 'https://github.com/opendiving/opendiving-commons', 'ODbL 1.0 / CC0'],
  ['Wikidata', 'https://www.wikidata.org', 'CC0'],
  ['Wikivoyage', 'https://en.wikivoyage.org', 'CC BY-SA 4.0'],
  ['Province of British Columbia', 'https://www2.gov.bc.ca/gov/content/data/open-data/open-government-licence-bc', 'OGL BC 2.0'],
  ['Government of Bermuda', 'https://www.gov.bm', 'Open'],
  ['Área de Conservación Marina Coco', 'https://www.sinac.go.cr', 'No comercial'],
  ['NOAA, Florida FWC', 'https://floridakeys.noaa.gov', 'Public domain'],
  ['Reef Life Survey, IMOS National Reef Monitoring Network (AODN)', 'https://reeflifesurvey.com', 'CC BY 4.0'],
  ['Seasearch, Marine Conservation Society (GBIF)', 'https://www.seasearch.org.uk', 'CC BY 4.0'],
  ['BOE, órdenes de las reservas marinas', 'https://www.boe.es', 'Texto legal'],
  ['Diveboard', 'https://www.gbif.org/dataset/66f6192f-6cc0-45fd-a2d1-e76f5ae3eab2', 'CC BY-NC 4.0'],
  ['iNaturalist', 'https://www.inaturalist.org', 'CC'],
  ['FishBase, SeaLifeBase', 'https://www.fishbase.se', 'CC BY-NC 4.0'],
  ['Wikipedia', 'https://www.wikipedia.org', 'CC BY-SA 4.0'],
  ['Natural Earth', 'https://www.naturalearthdata.com', 'Public domain'],
  ['GeoNames', 'https://www.geonames.org', 'CC BY 4.0'],
]
const MAPS: Credit[] = [
  ['Sentinel-2 cloudless 2024, EOX', 'https://cloudless.eox.at', 'CC BY-NC-SA 4.0'],
  ['NASA Blue Marble, GIBS', 'https://earthdata.nasa.gov/gibs', 'Public domain'],
  ['PNOA, IGN España', 'https://www.scne.es', 'CC BY 4.0 scne.es'],
  ['BD ORTHO, IGN France', 'https://geoservices.ign.fr', 'Licence Ouverte 2.0'],
  ['USGS The National Map', 'https://www.usgs.gov', 'Public domain'],
  ['Terrain Tiles, Mapzen', 'https://registry.opendata.aws/terrain-tiles/', 'Open'],
  ['Wikimedia Commons', 'https://commons.wikimedia.org', 'CC'],
  ['Photon, komoot', 'https://photon.komoot.io', 'ODbL'],
  ['OpenFreeMap, OpenMapTiles', 'https://openfreemap.org', 'ODbL'],
  ['Open-Meteo', 'https://open-meteo.com', 'CC BY 4.0'],
  ['MapLibre', 'https://maplibre.org', 'BSD-3'],
  ['Mediabunny', 'https://mediabunny.dev', 'MPL-2.0'],
  ['BioCLIP 2, Imageomics', 'https://huggingface.co/imageomics/bioclip-2', 'MIT'],
  ['ONNX Runtime', 'https://onnxruntime.ai', 'MIT'],
  ['Tesseract, tesseract.js', 'https://github.com/naptha/tesseract.js', 'Apache-2.0'],
]
const List = ({ of }: { of: Credit[] }) => <ul className="credits">{of.map(([n, u, l]) => <li key={n}><a href={u} target="_blank" rel="noreferrer">{n}</a><small>{l}</small></li>)}</ul>

export function AboutPanel() {
  const t = useT(), { sites, lang, setLang, acct, open } = useStore()
  return <Panel title={t('about')} className="about">
    <Band k={1}><p className="say">{t('aboutP')}</p>
      <ul className="credits">{(['dive', 'diveboard', 'survey', 'feature'] as const).map(k => [k, sites.filter(s => s.tier === k).length] as const).filter(x => x[1]).map(([k, n]) => <li key={k}><span><i className={`dot ${k}`} />{t(`t_${k}`)}</span><b>{n.toLocaleString(lang)}</b></li>)}</ul></Band>
    <Band k={2}><h3>{t('signs')}</h3><ul className="signs">{([['down', 'signDown'], ['up', 'signUp'], ['ok', 'signOk']] as const).map(([h, k]) => <li key={h}><Hand sign={h} size={84} />{t(k)}</li>)}</ul></Band>
    <Band k="mine"><h3>{t('giftMake')}</h3>{cloudOn ? <><p>{t('giftP')}</p><button className="btn primary" onClick={() => open('gift')}><GiftIcon />{t('giftGo')}</button></> : <GiftMaker />}</Band>
    <Band k={3}><h3>{t('tongue')}</h3><div className="pills langs">{([['ca', 'Català'], ['es', 'Castellano'], ['en', 'English']] as const).map(([k, n]) => <button key={k} lang={k} aria-pressed={lang === k} onClick={() => setLang(k)}>{n}</button>)}</div></Band>
    <Band k={4}><p>{t(acct ? 'privacyC' : 'privacy')} {t('privacy2')} {t('safety')}</p>{cloudOn && <p><a href={`${import.meta.env.BASE_URL}privacitat.html`} target="_blank" rel="noreferrer">{t('policy')}</a></p>}</Band>
    <Band k={5}><h3>{t('source')}</h3><List of={DATA} />
      <p><a href={`${import.meta.env.BASE_URL}data/sites.json`} download>{t('download')} (ODbL 1.0)</a></p>
      <h3>{t('imagery')}</h3><List of={MAPS} /></Band>
  </Panel>
}
