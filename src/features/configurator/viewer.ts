/** The 3D viewer (three.js + R3F). Import it only lazily: `dynamic(() => import('…/viewer'), { ssr: false })`. */
export { default, INTERACTIVE_3D_MARK } from './engine/Viewer';
