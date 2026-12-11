/**
 * 배경 일러스트. src/assets/places/ 에 파일을 넣기만 하면 자동 반영 (없으면 기본 색 배경).
 * - {placeId}.png       장소 화면 배경 (세로 9:16)
 * - {placeId}_card.png  마을 지도의 장소 카드 그림 (가로 4:3)
 * - village.png         마을 화면 상단 그림 (가로 16:9)
 */
const ART = import.meta.glob('../assets/places/*.{png,jpg,webp}', { eager: true, as: 'url' }) as Record<string, string>;

const find = (name: string) =>
  ART[`../assets/places/${name}.png`] ?? ART[`../assets/places/${name}.jpg`] ?? ART[`../assets/places/${name}.webp`];

export const placeBg = (placeId: string) => find(placeId);
export const placeCard = (placeId: string) => find(`${placeId}_card`);
export const villageArt = () => find('village');
