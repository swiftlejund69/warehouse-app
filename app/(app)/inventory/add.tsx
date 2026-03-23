import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../lib/auth';
import { Input } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';
import { colors, fontSize, spacing, borderRadius } from '../../../lib/theme';
import { Category } from '../../../types/database';

export default function AddItemScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitType, setUnitType] = useState('piece');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [threshold, setThreshold] = useState('5');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase
      .from('categories')
      .select('*')
      .order('name')
      .then(({ data }) => setCategories(data || []));
  }, []);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
    }
  };

  const uploadImage = async (): Promise<string | null> => {
    if (!imageUri) return null;

    const ext = imageUri.split('.').pop();
    const fileName = `${Date.now()}.${ext}`;
    const response = await fetch(imageUri);
    const blob = await response.blob();

    const { data, error } = await supabase.storage
      .from('item-images')
      .upload(fileName, blob, { contentType: `image/${ext}` });

    if (error) return null;

    const { data: urlData } = supabase.storage
      .from('item-images')
      .getPublicUrl(data.path);

    return urlData.publicUrl;
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter an item name');
      return;
    }

    setSaving(true);
    try {
      const imageUrl = await uploadImage();

      const { data, error } = await supabase
        .from('items')
        .insert({
          name: name.trim(),
          description: description.trim() || null,
          quantity: parseInt(quantity) || 0,
          unit_type: unitType || 'piece',
          category_id: categoryId,
          low_stock_threshold: parseInt(threshold) || 5,
          image_url: imageUrl,
        })
        .select()
        .single();

      if (error) throw error;

      await supabase.from('activity_logs').insert({
        user_id: user!.id,
        action: 'create_item',
        entity_type: 'item',
        entity_id: data.id,
        details: { name: name.trim() },
      });

      router.back();
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        <TouchableOpacity style={styles.imageUpload} onPress={pickImage}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.uploadedImage} />
          ) : (
            <>
              <Ionicons name="camera-outline" size={32} color={colors.textLight} />
              <Text style={styles.uploadText}>Add Photo</Text>
            </>
          )}
        </TouchableOpacity>

        <Input label="Item Name *" value={name} onChangeText={setName} placeholder="Enter item name" />

        <Input
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Enter description"
          multiline
          numberOfLines={3}
        />

        <Text style={styles.label}>Category</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoryScroll}
        >
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[styles.catChip, categoryId === cat.id && styles.catChipActive]}
              onPress={() => setCategoryId(cat.id === categoryId ? null : cat.id)}
            >
              <Text style={[styles.catChipText, categoryId === cat.id && styles.catChipTextActive]}>
                {cat.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.row}>
          <Input
            label="Quantity"
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="number-pad"
            placeholder="0"
            containerStyle={{ flex: 1 }}
          />
          <Input
            label="Unit Type"
            value={unitType}
            onChangeText={setUnitType}
            placeholder="piece"
            containerStyle={{ flex: 1 }}
          />
        </View>

        <Input
          label="Low Stock Threshold"
          value={threshold}
          onChangeText={setThreshold}
          keyboardType="number-pad"
          placeholder="5"
        />

        <Button title="Add Item" onPress={handleSave} loading={saving} size="lg" style={styles.saveBtn} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
  },
  imageUpload: {
    width: '100%',
    height: 180,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  uploadedImage: {
    width: '100%',
    height: '100%',
  },
  uploadText: {
    fontSize: fontSize.sm,
    color: colors.textLight,
    marginTop: spacing.xs,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  categoryScroll: {
    marginBottom: spacing.md,
  },
  catChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
  },
  catChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  catChipText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  catChipTextActive: {
    color: colors.white,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  saveBtn: {
    marginTop: spacing.md,
  },
});
