import {Config} from '@remotion/cli/config';

Config.setOverwriteOutput(true);
Config.setVideoImageFormat('jpeg');
Config.setCodec('h264');
Config.setCrf(15);
Config.setPixelFormat('yuv420p');
