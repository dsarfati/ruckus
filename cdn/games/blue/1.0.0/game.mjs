import {helloScene} from '/runtimes/ruckus/1.0.0/hello-scene.mjs?module=1';
export const background='#245fa8';
export const createScene=(Phaser,complete,ready)=>helloScene(Phaser,{title:'BLUE ROOM',points:150},complete,ready);
