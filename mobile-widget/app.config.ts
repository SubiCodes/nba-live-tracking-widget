import type { ConfigContext, ExpoConfig } from 'expo/config';
import type { WithAndroidWidgetsParams } from 'react-native-android-widget';

const widgetConfig: WithAndroidWidgetsParams = {
    widgets: [
        {
            name: 'Hello',
            label: 'My Hello Widget',
            minWidth: '320dp',
            minHeight: '120dp',
            targetCellWidth: 5,
            targetCellHeight: 2,
            description: 'This is my first Expo widget',
            // previewImage: './assets/widget-preview/hello.png',
            updatePeriodMillis: 0,
            resizeMode: 'horizontal|vertical',
        },
    ],
};

export default ({ config }: ConfigContext): ExpoConfig => ({
    ...config,
    name: 'Warriors Score Widget',
    slug: 'warriors-score-widget',
    plugins: [
        ['react-native-android-widget', widgetConfig],
    ],
    android: {
        package: 'com.subicodes.nbalivewidget',
    },
});