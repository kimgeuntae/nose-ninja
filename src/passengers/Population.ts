import { seatPlaces, type Place } from './Seating.ts'
import type { PassengerSpec, Persona } from './Passenger'

const looks = [
  ['#b97854', '#a35a42', '#302824', 1],
  ['#e1a47c', '#526b88', '#48352a', 2],
  ['#dca17b', '#c1974d', '#c1b3a1', 2],
  ['#986044', '#7d5968', '#302725', 0],
  ['#d39469', '#47766c', '#37302a', 1],
  ['#e0a27b', '#77638a', '#544039', 2],
  ['#a96e50', '#5c8279', '#302820', 0],
  ['#d59870', '#b66c4b', '#493126', 1],
  ['#c58d69', '#557396', '#382d26', 2],
  ['#e2ab82', '#8c7858', '#a3917c', 1],
  ['#ac7658', '#586a91', '#2f2925', 0],
  ['#efb995', '#a46176', '#654838', 1],
] as const
const activities: readonly Persona[] = ['phone', 'book', 'window', 'observer', 'skeptic']

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function makePassenger(place: Place, usedLooks: ReadonlySet<number>, random = Math.random): PassengerSpec {
  const available = looks.map((_, index) => index).filter(index => !usedLooks.has(index))
  const choices = available.length ? available : looks.map((_, index) => index)
  const appearanceId = choices[Math.floor(random() * choices.length)]
  const [skin, coat, hair, style] = looks[appearanceId]
  const persona = activities[Math.floor(random() * activities.length)]
  return { x: place.x, z: place.z, yaw: place.yaw, pose: place.pose, skin, coat, hair, style, persona, appearanceId }
}

const previewSeats = [0, 3, 6, 9]
export function previewPopulation(): { spec: PassengerSpec; place: Place }[] {
  return previewSeats.map((seatIndex, appearanceId) => {
    const place = seatPlaces[seatIndex]
    const [skin, coat, hair, style] = looks[appearanceId]
    const persona = (['phone', 'book', 'window', 'observer'] as const)[appearanceId]
    return { place, spec: { x: place.x, z: place.z, yaw: place.yaw, pose: place.pose,
      skin, coat, hair, style, persona, appearanceId } }
  })
}

export function initialPopulation(random = Math.random, excludePreview = false): { spec: PassengerSpec; place: Place }[] {
  const counts = [3, 5, 6, 7, 8]
  const count = excludePreview ? counts[Math.floor(random() * counts.length)] : 3 + Math.floor(random() * 5)
  const places = shuffled(seatPlaces, random).slice(0, count)
  const used = new Set<number>(excludePreview ? [0, 1, 2, 3] : [])
  return places.map(place => {
    const spec = makePassenger(place, used, random)
    used.add(spec.appearanceId!)
    return { spec, place }
  })
}
