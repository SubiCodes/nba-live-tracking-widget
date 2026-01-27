import React from 'react';
import { View, StyleSheet } from 'react-native';
import { WidgetPreview } from 'react-native-android-widget';
import { HelloWidget } from '../HelloWidget';

export default function WidgetPreviewScreen() {
    return (
        <View style={styles.container}>
            <WidgetPreview
                renderWidget={() => <HelloWidget />}
                width={320}
                height={200}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f0f0f0',
    },
});