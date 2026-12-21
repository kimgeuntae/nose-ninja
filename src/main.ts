import './style.css'
import { Game } from './core/Game'

const root = document.querySelector<HTMLElement>('#app')!
try {
  new Game(root)
} catch (error) {
  console.error(error)
  root.innerHTML = '<main class="panel"><h2>NOSE NINJA</h2><p>3D 화면을 시작할 수 없습니다. WebGL을 지원하는 브라우저에서 다시 열어 주세요.</p></main>'
}
