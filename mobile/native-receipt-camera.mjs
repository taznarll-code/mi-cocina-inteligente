import {Capacitor} from '@capacitor/core';
import {Camera} from '@capacitor/camera';
import {createReceiptCapture} from './receipt-capture.mjs';
window.KitchenNativeReceipt=Object.freeze({
 available:()=>Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable('Camera'),
 capture:createReceiptCapture({camera:Camera,location:window.location.href})
});
