export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_videos: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string
          duration_seconds: number
          error: string | null
          id: string
          is_published: boolean
          scenes: NonNullable<Json>
          status: string
          title: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          description?: string
          duration_seconds: number
          error?: string | null
          id?: string
          is_published?: boolean
          scenes?: NonNullable<Json>
          status?: string
          title?: string
          topic: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          duration_seconds?: number
          error?: string | null
          id?: string
          is_published?: boolean
          scenes?: NonNullable<Json>
          status?: string
          title?: string
          topic?: string
        }
        Relationships: []
      }
      article_drafts: {
        Row: {
          author_id: string | null
          category: string
          content: string
          created_at: string
          id: string
          image_path: string | null
          is_published: boolean
          published_at: string | null
          seo_description: string
          seo_title: string
          slug: string | null
          title: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          category?: string
          content: string
          created_at?: string
          id?: string
          image_path?: string | null
          is_published?: boolean
          published_at?: string | null
          seo_description: string
          seo_title: string
          slug?: string | null
          title: string
          topic: string
        }
        Update: {
          author_id?: string | null
          category?: string
          content?: string
          created_at?: string
          id?: string
          image_path?: string | null
          is_published?: boolean
          published_at?: string | null
          seo_description?: string
          seo_title?: string
          slug?: string | null
          title?: string
          topic?: string
        }
        Relationships: []
      }
      cities: {
        Row: {
          created_at: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      educational_videos: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          is_published: boolean
          title: string
          video_path: string | null
          youtube_id: string | null
          youtube_url: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_published?: boolean
          title: string
          video_path?: string | null
          youtube_id?: string | null
          youtube_url?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_published?: boolean
          title?: string
          video_path?: string | null
          youtube_id?: string | null
          youtube_url?: string | null
        }
        Relationships: []
      }
      hidden_accounts: {
        Row: {
          hidden_at: string
          hidden_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          hidden_at?: string
          hidden_by?: string | null
          user_id: string
        }
        Update: {
          hidden_at?: string
          hidden_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hidden_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hidden_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      job_request_notice_events: {
        Row: {
          created_at: string
          id: string
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          recipient_id: string
          sender_id: string
        }
        Update: {
          created_at?: string
          id?: string
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_request_notice_events_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_request_notice_events_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_request_notice_events_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_request_notice_events_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      job_requests: {
        Row: {
          created_at: string
          id: string
          message: string
          owner_id: string
          owner_name: string
          replied_at: string | null
          reply: string | null
          seeker_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          owner_id?: string
          owner_name?: string
          replied_at?: string | null
          reply?: string | null
          seeker_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          owner_id?: string
          owner_name?: string
          replied_at?: string | null
          reply?: string | null
          seeker_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_requests_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_requests_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_requests_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_requests_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          business_name: string
          city: string
          created_at: string
          description: string | null
          id: string
          is_filled: boolean
          owner_id: string
          phone: string | null
          role: string
          salary: string | null
          schedule: string
          title: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          city: string
          created_at?: string
          description?: string | null
          id?: string
          is_filled?: boolean
          owner_id?: string
          phone?: string | null
          role: string
          salary?: string | null
          schedule?: string
          title: string
        }
        Update: {
          business_name?: string
          city?: string
          created_at?: string
          description?: string | null
          id?: string
          is_filled?: boolean
          owner_id?: string
          phone?: string | null
          role?: string
          salary?: string | null
          schedule?: string
          title?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          pushed_at: string | null
          read_at: string | null
          title: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          pushed_at?: string | null
          read_at?: string | null
          title: string
          url?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          pushed_at?: string | null
          read_at?: string | null
          title?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      phone_reveals: {
        Row: {
          created_at: string
          day: string
          seeker_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          seeker_id: string
          viewer_id: string
        }
        Update: {
          created_at?: string
          day?: string
          seeker_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_reveals_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phone_reveals_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_reminders: {
        Row: {
          last_sent_at: string | null
          sent_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_sent_at?: string | null
          sent_count?: number
          user_id: string
        }
        Update: {
          last_sent_at?: string | null
          sent_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_reminders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_reminders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"] | null
          avatar_url: string | null
          city: string | null
          company_name: string | null
          created_at: string
          distribution_areas: string | null
          distribution_brands: string | null
          distribution_products: string | null
          experience_years: number | null
          full_name: string | null
          hide_phone: boolean
          id: string
          is_available: boolean
          order_terms: string | null
          phone: string | null
          product_photos: string[]
          profession: string | null
          signup_source: string | null
          skills: string[]
          updated_at: string
          profile_missing_fields: string[] | null
        }
        ComputedFields: "profile_missing_fields"
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          avatar_url?: string | null
          city?: string | null
          company_name?: string | null
          created_at?: string
          distribution_areas?: string | null
          distribution_brands?: string | null
          distribution_products?: string | null
          experience_years?: number | null
          full_name?: string | null
          hide_phone?: boolean
          id: string
          is_available?: boolean
          order_terms?: string | null
          phone?: string | null
          product_photos?: string[]
          profession?: string | null
          signup_source?: string | null
          skills?: string[]
          updated_at?: string
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          avatar_url?: string | null
          city?: string | null
          company_name?: string | null
          created_at?: string
          distribution_areas?: string | null
          distribution_brands?: string | null
          distribution_products?: string | null
          experience_years?: number | null
          full_name?: string | null
          hide_phone?: boolean
          id?: string
          is_available?: boolean
          order_terms?: string | null
          phone?: string | null
          product_photos?: string[]
          profession?: string | null
          signup_source?: string | null
          skills?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      quote_request_attempts: {
        Row: {
          client_key: string | null
          created_at: string
          phone_key: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          client_key?: string | null
          created_at?: string
          phone_key: string
          request_id: string
        }
        Update: {
          client_key?: string | null
          created_at?: string
          phone_key?: string
          request_id?: string
        }
        Relationships: []
      }
      quote_requests: {
        Row: {
          business_name: string
          city: string
          created_at: string
          distributor_id: string
          id: string
          notes: string
          owner_id: string
          owner_name: string
          phone: string
          products: string
          quantity: string
          replied_at: string | null
          reply: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          city: string
          created_at?: string
          distributor_id: string
          id?: string
          notes?: string
          owner_id?: string
          owner_name?: string
          phone: string
          products: string
          quantity: string
          replied_at?: string | null
          reply?: string | null
          status?: string
        }
        Update: {
          business_name?: string
          city?: string
          created_at?: string
          distributor_id?: string
          id?: string
          notes?: string
          owner_id?: string
          owner_name?: string
          phone?: string
          products?: string
          quantity?: string
          replied_at?: string | null
          reply?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_requests_distributor_id_fkey"
            columns: ["distributor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_requests_distributor_id_fkey"
            columns: ["distributor_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_requests_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_requests_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          author_id: string
          author_name: string
          author_type: Database["public"]["Enums"]["account_type"]
          comment: string
          commitment: number | null
          communication: number | null
          created_at: string
          id: string
          is_hidden: boolean
          professionalism: number | null
          quality: number | null
          rating: number
          replied_at: string | null
          reply: string | null
          seeker_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_name: string
          author_type?: Database["public"]["Enums"]["account_type"]
          comment?: string
          commitment?: number | null
          communication?: number | null
          created_at?: string
          id?: string
          is_hidden?: boolean
          professionalism?: number | null
          quality?: number | null
          rating: number
          replied_at?: string | null
          reply?: string | null
          seeker_id: string
        }
        Update: {
          author_id?: string
          author_name?: string
          author_type?: Database["public"]["Enums"]["account_type"]
          comment?: string
          commitment?: number | null
          communication?: number | null
          created_at?: string
          id?: string
          is_hidden?: boolean
          professionalism?: number | null
          quality?: number | null
          rating?: number
          replied_at?: string | null
          reply?: string | null
          seeker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      service_call_attempts: {
        Row: {
          client_key: string | null
          created_at: string
          id: string
          phone_key: string
        }
        ComputedFields: never
        Insert: {
          client_key?: string | null
          created_at?: string
          id?: string
          phone_key: string
        }
        Update: {
          client_key?: string | null
          created_at?: string
          id?: string
          phone_key?: string
        }
        Relationships: []
      }
      service_calls: {
        Row: {
          city: string
          created_at: string
          description: string
          guest_token_hash: string | null
          id: string
          owner_id: string | null
          owner_name: string
          phone: string
          status: string
          taken_at: string | null
          taker_id: string | null
          taker_name: string | null
          taker_phone: string | null
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          description: string
          guest_token_hash?: string | null
          id?: string
          owner_id?: string | null
          owner_name?: string
          phone: string
          status?: string
          taken_at?: string | null
          taker_id?: string | null
          taker_name?: string | null
          taker_phone?: string | null
        }
        Update: {
          city?: string
          created_at?: string
          description?: string
          guest_token_hash?: string | null
          id?: string
          owner_id?: string | null
          owner_name?: string
          phone?: string
          status?: string
          taken_at?: string | null
          taker_id?: string | null
          taker_name?: string | null
          taker_phone?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          id: number
          notify_new_job: boolean
          notify_new_listing: boolean
          notify_new_profile: boolean
          notify_new_review: boolean
          notify_profile_reminders: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          notify_new_job?: boolean
          notify_new_listing?: boolean
          notify_new_profile?: boolean
          notify_new_review?: boolean
          notify_profile_reminders?: boolean
          updated_at?: string
        }
        Update: {
          id?: number
          notify_new_job?: boolean
          notify_new_listing?: boolean
          notify_new_profile?: boolean
          notify_new_review?: boolean
          notify_profile_reminders?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      souk_coffee_products: {
        Row: {
          company_id: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          kind: string
          min_order: string
          name: string
          origin: string
          photos: string[]
          quantity: string
          quote_click_count: number
          roast: string | null
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          kind: string
          min_order: string
          name: string
          origin?: string
          photos?: string[]
          quantity: string
          quote_click_count?: number
          roast?: string | null
          updated_at?: string
          view_count?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          kind?: string
          min_order?: string
          name?: string
          origin?: string
          photos?: string[]
          quantity?: string
          quote_click_count?: number
          roast?: string | null
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "souk_coffee_products_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "souk_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      souk_companies: {
        Row: {
          city: string
          created_at: string
          id: string
          name: string
          show_phone: boolean
          sub_end: string
          sub_start: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          id?: string
          name: string
          show_phone?: boolean
          sub_end: string
          sub_start: string
          updated_at?: string
          whatsapp: string
        }
        Update: {
          city?: string
          created_at?: string
          id?: string
          name?: string
          show_phone?: boolean
          sub_end?: string
          sub_start?: string
          updated_at?: string
          whatsapp?: string
        }
        Relationships: []
      }
      souk_listing_creations: {
        Row: {
          created_at: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          owner_id: string
        }
        Update: {
          created_at?: string
          owner_id?: string
        }
        Relationships: []
      }
      souk_listings: {
        Row: {
          brand: string
          city: string
          condition: string
          created_at: string
          description: string
          groups: number | null
          hidden_reason: string | null
          id: string
          kind: string
          model: string
          owner_id: string
          phone_consent: boolean
          photos: string[]
          price_mad: number
          sold_at: string | null
          status: string
          updated_at: string
          warranty_months: number | null
        }
        ComputedFields: never
        Insert: {
          brand: string
          city: string
          condition: string
          created_at?: string
          description?: string
          groups?: number | null
          hidden_reason?: string | null
          id?: string
          kind: string
          model?: string
          owner_id: string
          phone_consent?: boolean
          photos: string[]
          price_mad: number
          sold_at?: string | null
          status?: string
          updated_at?: string
          warranty_months?: number | null
        }
        Update: {
          brand?: string
          city?: string
          condition?: string
          created_at?: string
          description?: string
          groups?: number | null
          hidden_reason?: string | null
          id?: string
          kind?: string
          model?: string
          owner_id?: string
          phone_consent?: boolean
          photos?: string[]
          price_mad?: number
          sold_at?: string | null
          status?: string
          updated_at?: string
          warranty_months?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "souk_listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "souk_listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      souk_new_listings: {
        Row: {
          brand: string
          company_id: string
          created_at: string
          description: string
          groups: number | null
          id: string
          is_active: boolean
          kind: string
          model: string
          photos: string[]
          quote_click_count: number
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          brand: string
          company_id: string
          created_at?: string
          description?: string
          groups?: number | null
          id?: string
          is_active?: boolean
          kind: string
          model?: string
          photos?: string[]
          quote_click_count?: number
          updated_at?: string
          view_count?: number
        }
        Update: {
          brand?: string
          company_id?: string
          created_at?: string
          description?: string
          groups?: number | null
          id?: string
          is_active?: boolean
          kind?: string
          model?: string
          photos?: string[]
          quote_click_count?: number
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "souk_new_listings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "souk_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      souk_phone_reveals: {
        Row: {
          created_at: string
          day: string
          seller_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          seller_id: string
          viewer_id: string
        }
        Update: {
          created_at?: string
          day?: string
          seller_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "souk_phone_reveals_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "souk_phone_reveals_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      souk_reports: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          note: string
          reason: string
          reporter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          note?: string
          reason: string
          reporter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          note?: string
          reason?: string
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "souk_reports_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "souk_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "souk_reports_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "souk_public_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      souk_review_requests: {
        Row: {
          listing_id: string
          pending: boolean
          requested_at: string
        }
        ComputedFields: never
        Insert: {
          listing_id: string
          pending?: boolean
          requested_at?: string
        }
        Update: {
          listing_id?: string
          pending?: boolean
          requested_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "souk_review_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "souk_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "souk_review_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "souk_public_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      trust_adjustments: {
        Row: {
          adjustment: number
          note: string
          seeker_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjustment?: number
          note?: string
          seeker_id: string
          updated_at?: string
        }
        Update: {
          adjustment?: number
          note?: string
          seeker_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trust_adjustments_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trust_adjustments_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: true
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verified_accounts: {
        Row: {
          user_id: string
          verified_at: string
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          user_id: string
          verified_at?: string
          verified_by?: string | null
        }
        Update: {
          user_id?: string
          verified_at?: string
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verified_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verified_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_quote_requests: {
        Row: {
          business_name: string
          city: string
          created_at: string
          distributor_id: string
          id: string
          notes: string
          phone: string
          products: string
          quantity: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          city: string
          created_at?: string
          distributor_id: string
          id: string
          notes?: string
          phone: string
          products: string
          quantity: string
        }
        Update: {
          business_name?: string
          city?: string
          created_at?: string
          distributor_id?: string
          id?: string
          notes?: string
          phone?: string
          products?: string
          quantity?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_quote_requests_distributor_id_fkey"
            columns: ["distributor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_quote_requests_distributor_id_fkey"
            columns: ["distributor_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_seekers: {
        Row: {
          avatar_url: string | null
          can_contact: boolean | null
          city: string | null
          company_name: string | null
          created_at: string | null
          distribution_areas: string | null
          distribution_brands: string | null
          distribution_products: string | null
          experience_years: number | null
          full_name: string | null
          has_phone: boolean | null
          id: string | null
          is_available: boolean | null
          order_terms: string | null
          phone: string | null
          product_photos: string[] | null
          profession: string | null
          skills: string[] | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          can_contact?: never
          city?: string | null
          company_name?: string | null
          created_at?: string | null
          distribution_areas?: string | null
          distribution_brands?: string | null
          distribution_products?: string | null
          experience_years?: number | null
          full_name?: string | null
          has_phone?: never
          id?: string | null
          is_available?: boolean | null
          order_terms?: string | null
          phone?: never
          product_photos?: string[] | null
          profession?: string | null
          skills?: string[] | null
        }
        Update: {
          avatar_url?: string | null
          can_contact?: never
          city?: string | null
          company_name?: string | null
          created_at?: string | null
          distribution_areas?: string | null
          distribution_brands?: string | null
          distribution_products?: string | null
          experience_years?: number | null
          full_name?: string | null
          has_phone?: never
          id?: string | null
          is_available?: boolean | null
          order_terms?: string | null
          phone?: never
          product_photos?: string[] | null
          profession?: string | null
          skills?: string[] | null
        }
        Relationships: []
      }
      public_trust_adjustments: {
        Row: {
          adjustment: number | null
          seeker_id: string | null
        }
        ComputedFields: never
        Insert: {
          adjustment?: number | null
          seeker_id?: string | null
        }
        Update: {
          adjustment?: number | null
          seeker_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trust_adjustments_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trust_adjustments_seeker_id_fkey"
            columns: ["seeker_id"]
            isOneToOne: true
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
      souk_coffee_public_products: {
        Row: {
          company_city: string | null
          company_id: string | null
          company_name: string | null
          company_shows_phone: boolean | null
          created_at: string | null
          description: string | null
          id: string | null
          kind: string | null
          min_order: string | null
          name: string | null
          origin: string | null
          photos: string[] | null
          quantity: string | null
          roast: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "souk_coffee_products_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "souk_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      souk_new_public_listings: {
        Row: {
          brand: string | null
          company_city: string | null
          company_id: string | null
          company_name: string | null
          company_shows_phone: boolean | null
          created_at: string | null
          description: string | null
          groups: number | null
          id: string | null
          kind: string | null
          model: string | null
          photos: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "souk_new_listings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "souk_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      souk_public_listings: {
        Row: {
          brand: string | null
          city: string | null
          condition: string | null
          created_at: string | null
          description: string | null
          groups: number | null
          id: string | null
          kind: string | null
          model: string | null
          owner_id: string | null
          photos: string[] | null
          price_mad: number | null
          seller_city: string | null
          seller_has_phone: boolean | null
          seller_is_professional: boolean | null
          seller_name: string | null
          seller_profession: string | null
          seller_type: string | null
          sold_at: string | null
          status: string | null
          updated_at: string | null
          warranty_months: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "souk_listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "souk_listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_seekers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_service_call: { Args: { _id: string }; Returns: boolean }
      admin_moderate_listing: {
        Args: { _action: string; _id: string; _reason: string }
        Returns: boolean
      }
      can_see_coffee_products: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      claim_quote_request_slot: {
        Args: { _client_key: string; _phone_key: string; _request_id: string }
        Returns: string
      }
      claim_service_call_slot: {
        Args: { _client_key: string; _phone_key: string }
        Returns: string
      }
      ensure_profile_reminder: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      open_service_calls: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          created_at: string
          description: string
          id: string
          requester_first_name: string
        }[]
      }
      profile_missing_fields: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["profiles"]["Row"],
            Database["public"]["Tables"]["profiles"]["ComputedFields"]
          >
        }
        Returns: string[]
      }
      record_coffee_product_view: { Args: { _id: string }; Returns: undefined }
      record_new_listing_view: { Args: { _id: string }; Returns: undefined }
      request_coffee_product_quote: { Args: { _id: string }; Returns: string }
      request_listing_review: { Args: { _id: string }; Returns: string }
      request_new_listing_quote: { Args: { _id: string }; Returns: string }
      reveal_listing_phone: { Args: { _listing_id: string }; Returns: string }
      reveal_seeker_phone: { Args: { _seeker_id: string }; Returns: string }
      seeker_trust_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          accepted: number
          answered: number
          seeker_id: string
          total: number
        }[]
      }
      souk_short_name: { Args: { _name: string }; Returns: string }
      souk_store_counts: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      account_type: "owner" | "seeker"
      app_role: "admin" | "moderator" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      account_type: ["owner", "seeker"],
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
