import {helloScene} from '/runtimes/ruckus/1.0.0/hello-scene.mjs?module=1';
export const background='#248454';
export const createScene=(Phaser,complete,ready)=>helloScene(Phaser,{title:'GREEN ROOM',points:200},complete,ready);
