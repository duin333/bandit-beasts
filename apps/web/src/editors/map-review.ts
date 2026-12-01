import { MAPS } from '@bb/shared';
import { getMissingMapModels } from '../engine/assets';
import { GameScene } from '../engine/scene';
import { PRESETS, settings } from '../state/settings';

const preset = new URLSearchParams(location.search).get('quality');
if (preset === 'low' || preset === 'medium' || preset === 'high' || preset === 'ultra') Object.assign(settings, PRESETS[preset], { dynamicRes: false });
else Object.assign(settings, { bloom: false, grading: false, ambient: false });
const canvas = document.querySelector('canvas')!;
const scene = new GameScene(canvas);
scene.orbit = true;
Object.assign(window, { __gs: scene, __MAPS: MAPS, __getMissingMapModels: getMissingMapModels });
document.body.classList.add('ready');
