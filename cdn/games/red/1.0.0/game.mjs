import {helloScene} from '/runtimes/ruckus/1.0.0/hello-scene.mjs?module=1';
export const background='#a62b38';
export const createScene=(Phaser,complete,ready)=>helloScene(Phaser,{title:'RED ROOM',points:100},complete,ready);
