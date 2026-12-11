import Phaser from 'phaser';

class TestScene extends Phaser.Scene {
    constructor() { super('Test'); }
    create() {
        const { width, height } = this.scale;
        this.add.text(width / 2, height / 2, 'OLULER KOPRUSU', {
            fontFamily: '"Press Start 2P"', fontSize: '24px', color: '#e0e0e0'
        }).setOrigin(0.5);
    }
}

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
    scene: [TestScene]
};

new Phaser.Game(config);