import React from 'react';
import { View, Text, Modal, StyleSheet, ActivityIndicator } from 'react-native';
import { rh } from '../utils/responsive';
import commonStyles from '../styles/commonStyle';

const UpdateProgressModal = ({ visible, progress, status }) => {
    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="fade"
            statusBarTranslucent
        >
            <View style={styles.overlay}>
                <View style={styles.container}>
                    <Text style={styles.title}>Actualizando Aplicación</Text>

                    <View style={styles.progressContainer}>
                        <View style={[styles.progressBar, { width: `${progress}%` }]} />
                    </View>

                    <View style={styles.statusContainer}>
                        <Text style={styles.percentage}>{Math.round(progress)}%</Text>
                        <Text style={styles.statusText}>{status}</Text>
                    </View>

                    {progress < 100 && (
                        <ActivityIndicator
                            size="large"
                            color="#035096"
                            style={styles.spinner}
                        />
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.8)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    container: {
        width: '80%',
        backgroundColor: '#222',
        borderRadius: 16,
        padding: 30,
        alignItems: 'center',
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.30,
        shadowRadius: 4.65,
        elevation: 8,
    },
    title: {
        color: '#fff',
        fontSize: rh(22),
        fontWeight: 'bold',
        marginBottom: 30,
    },
    progressContainer: {
        width: '100%',
        height: 12,
        backgroundColor: '#444',
        borderRadius: 6,
        overflow: 'hidden',
        marginBottom: 16,
    },
    progressBar: {
        height: '100%',
        backgroundColor: '#035096',
        borderRadius: 6,
    },
    statusContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        alignItems: 'center',
        marginBottom: 10,
    },
    percentage: {
        color: '#fff',
        fontSize: rh(24),
        fontWeight: 'bold',
    },
    statusText: {
        color: '#aaa',
        fontSize: rh(16),
    },
    spinner: {
        marginTop: 20,
    }
});

export default UpdateProgressModal;
