// MUST be first import for Fast Refresh on web
import '@expo/metro-runtime';
import { App } from 'expo-router/build/qualified-entry';
import { renderRootComponent } from 'expo-router/build/renderRootComponent';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './widget-task-handler';

// Render the app
renderRootComponent(App);

// Register widget handler
registerWidgetTaskHandler(widgetTaskHandler);