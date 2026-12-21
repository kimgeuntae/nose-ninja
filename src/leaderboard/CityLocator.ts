type City = [name: string, country: string, latitude: number, longitude: number]

export function nearestCity(cities: City[], latitude: number, longitude: number) {
  let best: City | undefined
  let distance = Infinity
  const radians = Math.PI / 180
  for (const city of cities) {
    const dLat = (city[2] - latitude) * radians
    const dLon = (city[3] - longitude) * radians
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(latitude * radians) * Math.cos(city[2] * radians) * Math.sin(dLon / 2) ** 2
    const km = 12742 * Math.asin(Math.sqrt(Math.min(1, a)))
    if (km < distance) { best = city; distance = km }
  }
  return best && distance <= 75 ? { name: best[0], country: best[1] } : undefined
}

let cityData: Promise<City[]> | undefined
export async function locateCity(): Promise<string> {
  if (!navigator.geolocation) throw new Error('이 브라우저는 위치를 지원하지 않습니다.')
  const position = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error('위치를 확인할 수 없습니다. 도시를 직접 입력해 주세요.')),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }))
  cityData ??= fetch(new URL('cities.json', document.baseURI)).then(response => {
    if (!response.ok) throw new Error('도시 목록을 불러오지 못했습니다.')
    return response.json() as Promise<City[]>
  }).catch(error => { cityData = undefined; throw error })
  const city = nearestCity(await cityData, position.coords.latitude, position.coords.longitude)
  if (!city) throw new Error('가까운 도시를 찾지 못했습니다. 도시를 직접 입력해 주세요.')
  return `${city.name}, ${city.country}`
}
