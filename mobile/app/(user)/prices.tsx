import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform, Image, ScrollView } from 'react-native';
import axios from 'axios';
import { Stack, useLocalSearchParams } from 'expo-router';

import { API_URL } from '../../constants/API';
import { ChickenLoader } from '../../components/ChickenLoader';

export default function UserPrices() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { id } = useLocalSearchParams();

  useEffect(() => {
    const fetchPrices = async () => {
      try {
        const resp = await axios.get(`${API_URL}/prices`);
        if (resp.data && resp.data.length > 0) {
          const sortedPrices = [...resp.data].sort((a: any, b: any) => {
            const [dayA, monthA, yearA] = (a.date || '').split('/');
            const [dayB, monthB, yearB] = (b.date || '').split('/');
            const dateA = new Date(Number(yearA), Number(monthA) - 1, Number(dayA)).getTime();
            const dateB = new Date(Number(yearB), Number(monthB) - 1, Number(dayB)).getTime();
            return dateB - dateA;
          });

          if (id) {
            const item = sortedPrices.find((p: any) => p._id === id);
            setData(item || sortedPrices[0]);
          } else {
            setData(sortedPrices[0]);
          }
        }
      } catch (e) {
        console.log(e);
      } finally {
        setLoading(false);
      }
    };

    fetchPrices();
  }, [id]);

  if (loading) {
    return (
      <>
        <Stack.Screen options={{
          title: 'Price',
          headerStyle: { backgroundColor: '#F44336' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontSize: 20 },
        }} />
        <ChickenLoader message="Fetching latest prices..." />
      </>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Stack.Screen options={{
        title: 'Price',
        headerStyle: { backgroundColor: '#F44336' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontSize: 20 },
      }} />

      {data ? (
        <>
          <Text style={styles.dateText}>Date : {data.date}</Text>

          <View style={styles.districtContainer}>
            <View style={styles.districtHeader}>
              <Text style={styles.districtTitle}>{data.district}</Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.label}>Broiler Price</Text>
              <View style={styles.boxesContainer}>
                {data.broiler?.map((price: number, index: number) => (
                  <View key={index} style={styles.priceBox}>
                    <Text style={styles.priceText}>{price}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.row}>
              <Text style={styles.label}>Skin Chicken</Text>
              <View style={styles.boxesContainer}>
                <View style={styles.priceBox}>
                  <Text style={styles.priceText}>{data.skin}</Text>
                </View>
              </View>
            </View>

            <View style={styles.row}>
              <Text style={styles.label}>Skinless Chicken</Text>
              <View style={styles.boxesContainer}>
                <View style={styles.priceBox}>
                  <Text style={styles.priceText}>{data.skinless}</Text>
                </View>
              </View>
            </View>

            <View style={styles.row}>
              <Text style={styles.label}>Egg Price</Text>
              <View style={styles.boxesContainer}>
                <View style={styles.priceBox}>
                  <Text style={styles.priceText}>
                    {data.egg !== undefined && data.egg !== null ? data.egg : '-'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </>
      ) : (
        <Text style={{ textAlign: 'center', marginTop: 20 }}>No prices available</Text>
      )}

      {/* Footer Image */}
      <View style={styles.footer}>
        <Image source={require('../../assets/images/logo.png')} style={styles.chickenImage} resizeMode="contain" />
        <Text style={styles.footerText}>Price</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EAEAEA',
    padding: 15,
  },
  dateText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 10,
    fontWeight: '500',
  },
  districtContainer: {
    backgroundColor: '#FFF',
    borderRadius: 5,
    overflow: 'hidden',
    boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.2)',
    elevation: 3, // Android shadow
    marginBottom: 20,
  },
  districtHeader: {
    backgroundColor: '#F44336',
    padding: 10,
  },
  districtTitle: {
    color: '#FFF',
    fontSize: 18,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center', // vertically center
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
    flexWrap: 'wrap', // allow wrap if screen is very thin
  },
  label: {
    fontSize: 16,
    color: '#333',
    flex: 1,
    minWidth: 100, // keep the text legible
    marginBottom: 4,
  },
  boxesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    flex: 2, // give it slightly more width space to avoid cramping the 3 boxes
  },
  priceBox: {
    borderWidth: 1,
    borderColor: '#CCC',
    borderRadius: 4,
    paddingVertical: 5,
    paddingHorizontal: 8,
    marginLeft: 6,
    marginBottom: 4,
    minWidth: 45, // shrunk slightly to easily fit 3 on thin iPhones
    alignItems: 'center',
  },
  priceText: {
    fontSize: 16,
    color: '#777',
    fontWeight: '500',
  },
  footer: {
    alignItems: 'center',
    marginTop: 30,
    marginBottom: 40,
  },
  chickenImage: {
    width: 200,
    height: 200,
    borderRadius: 40,
  },
  footerText: {
    color: '#F44336',
    fontSize: 20,
    letterSpacing: 1,
    marginTop: 10,
  }
});
