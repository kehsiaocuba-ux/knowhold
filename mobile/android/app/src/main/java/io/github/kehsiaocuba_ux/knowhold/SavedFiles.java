package io.github.kehsiaocuba_ux.knowhold;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/**
 * Lets another app read a file Knowhold has just written: the player's guide or the Hall of Fame for a PDF
 * reader, a saved game for the Files app or an email. Only files Knowhold wrote in its own folder can be read,
 * and only by the app the player chooses, for as long as it is open.
 */
public class SavedFiles extends ContentProvider {
    static final String AUTHORITY = "io.github.kehsiaocuba_ux.knowhold.files";

    /** The app's own folder for files to hand over. */
    static File folder(Context context) {
        File dir = new File(context.getCacheDir(), "shared");
        dir.mkdirs();
        return dir;
    }

    /** A file name without any folder in it, so a file can only be written in that one folder. */
    static String safeName(String name) {
        String clean = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (clean.isEmpty() || clean.startsWith(".")) clean = "knowhold" + clean;
        return clean;
    }

    static Uri uriFor(File file) {
        return Uri.parse("content://" + AUTHORITY + "/" + Uri.encode(file.getName()));
    }

    private File fileFor(Uri uri) {
        return new File(folder(getContext()), safeName(uri.getLastPathSegment()));
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(fileFor(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public String getType(Uri uri) {
        return GameFiles.mime(uri.getLastPathSegment());
    }

    /** The other app asks for the name and the size to show them to the player. */
    @Override
    public Cursor query(Uri uri, String[] columns, String where, String[] whereArgs, String order) {
        File file = fileFor(uri);
        MatrixCursor cursor = new MatrixCursor(new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        cursor.addRow(new Object[] {file.getName(), file.length()});
        return cursor;
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        return null;
    }

    @Override
    public int update(Uri uri, ContentValues values, String where, String[] whereArgs) {
        return 0;
    }

    @Override
    public int delete(Uri uri, String where, String[] whereArgs) {
        return 0;
    }
}
