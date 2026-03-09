import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from sqlalchemy.orm import Session
from app.models.operation_log import OperationLog

logger = logging.getLogger(__name__)


class LogService:
    """Service for logging user operations"""

    def __init__(self, db: Session):
        self.db = db

    def log(
        self,
        user_id: str,
        username: str,
        action: str,
        resource_type: str,
        resource_id: Optional[str] = None,
        resource_name: Optional[str] = None,
        details: Optional[str] = None,
        ip_address: Optional[str] = None
    ) -> OperationLog:
        """Log a user operation"""
        try:
            log_entry = OperationLog(
                user_id=user_id,
                username=username,
                action=action,
                resource_type=resource_type,
                resource_id=resource_id,
                resource_name=resource_name,
                details=details,
                ip_address=ip_address
            )
            self.db.add(log_entry)
            self.db.commit()
            self.db.refresh(log_entry)
            return log_entry
        except Exception as e:
            logger.error(f"Failed to create operation log: {e}")
            self.db.rollback()
            raise

    def get_recent_logs(
        self,
        days: int = 3,
        limit: int = 100,
        user_id: Optional[str] = None
    ) -> List[OperationLog]:
        """Get recent operation logs"""
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        query = self.db.query(OperationLog).filter(
            OperationLog.created_at >= cutoff
        )

        if user_id:
            query = query.filter(OperationLog.user_id == user_id)

        return query.order_by(OperationLog.created_at.desc()).limit(limit).all()


# Action constants for consistent logging
class LogAction:
    LOGIN = "login"
    LOGOUT = "logout"
    UPLOAD_PACKET = "upload_packet"
    DELETE_PACKET = "delete_packet"
    DOWNLOAD_PACKET = "download_packet"
    CREATE_TAG = "create_tag"
    DELETE_TAG = "delete_tag"
    ADD_TAG_TO_PACKET = "add_tag_to_packet"
    REMOVE_TAG_FROM_PACKET = "remove_tag_from_packet"
    CREATE_USER = "create_user"
    DELETE_USER = "delete_user"
    UPDATE_USER_ROLE = "update_user_role"
    DISABLE_USER = "disable_user"
    ENABLE_USER = "enable_user"
