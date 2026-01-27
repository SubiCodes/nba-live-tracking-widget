import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { HelloWidget } from './HelloWidget';

const nameToWidget: Record<string, React.ComponentType> = {
    Hello: HelloWidget,
};

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
    const widgetInfo = props.widgetInfo;
    const WidgetComponent = nameToWidget[widgetInfo.widgetName as keyof typeof nameToWidget];

    switch (props.widgetAction) {
        case 'WIDGET_ADDED':
        case 'WIDGET_UPDATE':
        case 'WIDGET_RESIZED':
            if (WidgetComponent) {
                props.renderWidget(React.createElement(WidgetComponent));
            }
            break;
        case 'WIDGET_DELETED':
            // Clean up if needed
            break;
        case 'WIDGET_CLICK':
            console.log('Widget clicked!', props.clickActionData);
            break;
        default:
            break;
    }
}