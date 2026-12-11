import Phaser from 'phaser';
import MenuScene from './scenes/MenuScene.js';
import NicknameScene from './scenes/NicknameScene.js';
import GameOverScene from './scenes/GameOverScene.js';
import CRTScene from './fx/CRTScene.js';

const config = {
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#1a1a1f',
    pixelArt: true,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 960,
        height: 540
    },
    physics: { default: 'arcade', arcade: { gravity: { y: 900 }, debug: false } },
    dom: { createContainer: true },
    // CRTScene en sonda: her şeyin üstünde çizilsin
    scene: [MenuScene, NicknameScene, GameOverScene, CRTScene]
};

new Phaser.Game(config);